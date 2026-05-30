#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, token, Address, Env, Symbol
};

// -------------------------------------------------------------------------
// 1. Errors & Events Definitions (Professional Architecture)
// -------------------------------------------------------------------------

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
pub enum AuctionError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    AuctionEnded = 3,
    AuctionStillRunning = 4,
    BidTooLow = 5,
    WinnerCannotClaim = 6,
    NoBalanceToClaim = 7,
    BidsAlreadyExist = 8,
    Unauthorized = 9,
    AlreadyFinalized = 10,
}

// Structuring events for frontend event streaming indexers
struct AuctionEvents;
impl AuctionEvents {
    pub fn emit_bid(env: &Env, bidder: Address, amount: i128) {
        env.events().publish(
            (Symbol::new(env, "bid_placed"), bidder),
            amount
        );
    }
    pub fn emit_refund(env: &Env, user: Address, amount: i128) {
        env.events().publish(
            (Symbol::new(env, "refund_claimed"), user),
            amount
        );
    }
}

// -------------------------------------------------------------------------
// 2. Storage Structures
// -------------------------------------------------------------------------

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    AuctionInfo,
    UserBalance(Address),
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct AuctionMetadata {
    pub seller: Address,
    pub bid_token: Address,      // SEP-41 compliant token address
    pub highest_bidder: Address,
    pub highest_bid: i128,
    pub end_time: u64,
    pub finalized: bool,
}

// -------------------------------------------------------------------------
// 3. Main Contract Implementation
// -------------------------------------------------------------------------

#[contract]
pub struct NoLossAuctionContract;

#[contractimpl]
impl NoLossAuctionContract {
    
    /// Initializes an immutable configuration instance for the auction lifecycle.
    pub fn initialize(
        env: Env,
        seller: Address,
        bid_token: Address,
        duration_seconds: u64,
    ) -> Result<(), AuctionError> {
        if env.storage().persistent().has(&DataKey::AuctionInfo) {
            return Err(AuctionError::AlreadyInitialized);
        }

        let end_time = env.ledger().timestamp() + duration_seconds;
        let info = AuctionMetadata {
            seller: seller.clone(),
            bid_token,
            highest_bidder: seller, // Genesis state falls back to seller
            highest_bid: 0,
            end_time,
            finalized: false,
        };

        env.storage().persistent().set(&DataKey::AuctionInfo, &info);
        Ok(())
    }

    /// Places a bid, dynamically pooling assets and incrementing state changes.
    pub fn place_bid(env: Env, bidder: Address, amount: i128) -> Result<(), AuctionError> {
        bidder.require_auth();

        let mut info: AuctionMetadata = env
            .storage()
            .persistent()
            .get(&DataKey::AuctionInfo)
            .ok_or(AuctionError::NotInitialized)?;

        if env.ledger().timestamp() >= info.end_time {
            return Err(AuctionError::AuctionEnded);
        }
        if amount <= info.highest_bid {
            return Err(AuctionError::BidTooLow);
        }

        let user_key = DataKey::UserBalance(bidder.clone());
        let current_deposit: i128 = env.storage().persistent().get(&user_key).unwrap_or(0);
        let dynamic_top_up = amount - current_deposit;

        // Pull tokens securely via the SEP-41 standard client
        let token_client = token::Client::new(&env, &info.bid_token);
        token_client.transfer(&bidder, &env.current_contract_address(), &dynamic_top_up);
        // Update persistence layers
        env.storage().persistent().set(&user_key, &amount);
        info.highest_bidder = bidder.clone();
        info.highest_bid = amount;
        env.storage().persistent().set(&DataKey::AuctionInfo, &info);

        AuctionEvents::emit_bid(&env, bidder, amount);
        Ok(())
    }

    /// Safe manual exit strategy for non-winning bidders to redeem their capital pools.
    pub fn claim_refund(env: Env, user: Address) -> Result<(), AuctionError> {
        user.require_auth();

        let info: AuctionMetadata = env
            .storage()
            .persistent()
            .get(&DataKey::AuctionInfo)
            .ok_or(AuctionError::NotInitialized)?;

        if env.ledger().timestamp() < info.end_time {
            return Err(AuctionError::AuctionStillRunning);
        }
        if user == info.highest_bidder {
            return Err(AuctionError::WinnerCannotClaim);
        }

        let user_key = DataKey::UserBalance(user.clone());
        let user_balance: i128 = env
            .storage()
            .persistent()
            .get(&user_key)
            .ok_or(AuctionError::NoBalanceToClaim)?;

        if user_balance == 0 {
            return Err(AuctionError::NoBalanceToClaim);
        }

        // Return core principal capital back to user
        let token_client = token::Client::new(&env, &info.bid_token);
        token_client.transfer(&env.current_contract_address(), &user, &user_balance);

        env.storage().persistent().set(&user_key, &0i128);
        AuctionEvents::emit_refund(&env, user, user_balance);
        Ok(())
    }

    /// Finalizes settlement rules, transferring winning bids to the seller.
    pub fn finalize(env: Env) -> Result<(), AuctionError> {
        let mut info: AuctionMetadata = env
            .storage()
            .persistent()
            .get(&DataKey::AuctionInfo)
            .ok_or(AuctionError::NotInitialized)?;

        if env.ledger().timestamp() < info.end_time {
            return Err(AuctionError::AuctionStillRunning);
        }
        if info.finalized {
            return Err(AuctionError::AlreadyFinalized);
        }

        if info.highest_bid > 0 {
            let token_client = token::Client::new(&env, &info.bid_token);
            token_client.transfer(&env.current_contract_address(), &info.seller, &info.highest_bid);
            
            let winner_key = DataKey::UserBalance(info.highest_bidder.clone());
            env.storage().persistent().set(&winner_key, &0i128);
        }

        info.finalized = true;
        env.storage().persistent().set(&DataKey::AuctionInfo, &info);
        Ok(())
    }

    /// Complete teardown block if market interest was zero.
    pub fn cancel(env: Env, caller: Address) -> Result<(), AuctionError> {
        caller.require_auth();

        let info: AuctionMetadata = env
            .storage()
            .persistent()
            .get(&DataKey::AuctionInfo)
            .ok_or(AuctionError::NotInitialized)?;

        if caller != info.seller {
            return Err(AuctionError::Unauthorized);
        }
        if info.highest_bid > 0 {
            return Err(AuctionError::BidsAlreadyExist);
        }

        env.storage().persistent().remove(&DataKey::AuctionInfo);
        Ok(())
    }

    /// Exposes state vector attributes directly to frontends.
    pub fn get_auction_info(env: Env) -> Result<AuctionMetadata, AuctionError> {
        env.storage()
            .persistent()
            .get(&DataKey::AuctionInfo)
            .ok_or(AuctionError::NotInitialized)
    }
}