import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}




export type DataKey = {tag: "AuctionInfo", values: void} | {tag: "UserBalance", values: readonly [string]};

export const AuctionError = {
  1: {message:"AlreadyInitialized"},
  2: {message:"NotInitialized"},
  3: {message:"AuctionEnded"},
  4: {message:"AuctionStillRunning"},
  5: {message:"BidTooLow"},
  6: {message:"WinnerCannotClaim"},
  7: {message:"NoBalanceToClaim"},
  8: {message:"BidsAlreadyExist"},
  9: {message:"Unauthorized"},
  10: {message:"AlreadyFinalized"}
}


export interface AuctionMetadata {
  bid_token: string;
  end_time: u64;
  finalized: boolean;
  highest_bid: i128;
  highest_bidder: string;
  seller: string;
}

export interface Client {
  /**
   * Construct and simulate a cancel transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Complete teardown block if market interest was zero.
   */
  cancel: ({caller}: {caller: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a finalize transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Finalizes settlement rules, transferring winning bids to the seller.
   */
  finalize: (options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a place_bid transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Places a bid, dynamically pooling assets and incrementing state changes.
   */
  place_bid: ({bidder, amount}: {bidder: string, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a initialize transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Initializes an immutable configuration instance for the auction lifecycle.
   */
  initialize: ({seller, bid_token, duration_seconds}: {seller: string, bid_token: string, duration_seconds: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a claim_refund transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Safe manual exit strategy for non-winning bidders to redeem their capital pools.
   */
  claim_refund: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_auction_info transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Exposes state vector attributes directly to frontends.
   */
  get_auction_info: (options?: MethodOptions) => Promise<AssembledTransaction<Result<AuctionMetadata>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAgAAAAAAAAAAAAAAB0RhdGFLZXkAAAAAAgAAAAAAAAAAAAAAC0F1Y3Rpb25JbmZvAAAAAAEAAAAAAAAAC1VzZXJCYWxhbmNlAAAAAAEAAAAT",
        "AAAABAAAAAAAAAAAAAAADEF1Y3Rpb25FcnJvcgAAAAoAAAAAAAAAEkFscmVhZHlJbml0aWFsaXplZAAAAAAAAQAAAAAAAAAOTm90SW5pdGlhbGl6ZWQAAAAAAAIAAAAAAAAADEF1Y3Rpb25FbmRlZAAAAAMAAAAAAAAAE0F1Y3Rpb25TdGlsbFJ1bm5pbmcAAAAABAAAAAAAAAAJQmlkVG9vTG93AAAAAAAABQAAAAAAAAARV2lubmVyQ2Fubm90Q2xhaW0AAAAAAAAGAAAAAAAAABBOb0JhbGFuY2VUb0NsYWltAAAABwAAAAAAAAAQQmlkc0FscmVhZHlFeGlzdAAAAAgAAAAAAAAADFVuYXV0aG9yaXplZAAAAAkAAAAAAAAAEEFscmVhZHlGaW5hbGl6ZWQAAAAK",
        "AAAAAQAAAAAAAAAAAAAAD0F1Y3Rpb25NZXRhZGF0YQAAAAAGAAAAAAAAAAliaWRfdG9rZW4AAAAAAAATAAAAAAAAAAhlbmRfdGltZQAAAAYAAAAAAAAACWZpbmFsaXplZAAAAAAAAAEAAAAAAAAAC2hpZ2hlc3RfYmlkAAAAAAsAAAAAAAAADmhpZ2hlc3RfYmlkZGVyAAAAAAATAAAAAAAAAAZzZWxsZXIAAAAAABM=",
        "AAAAAAAAADRDb21wbGV0ZSB0ZWFyZG93biBibG9jayBpZiBtYXJrZXQgaW50ZXJlc3Qgd2FzIHplcm8uAAAABmNhbmNlbAAAAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAxBdWN0aW9uRXJyb3I=",
        "AAAAAAAAAERGaW5hbGl6ZXMgc2V0dGxlbWVudCBydWxlcywgdHJhbnNmZXJyaW5nIHdpbm5pbmcgYmlkcyB0byB0aGUgc2VsbGVyLgAAAAhmaW5hbGl6ZQAAAAAAAAABAAAD6QAAAAIAAAfQAAAADEF1Y3Rpb25FcnJvcg==",
        "AAAAAAAAAEhQbGFjZXMgYSBiaWQsIGR5bmFtaWNhbGx5IHBvb2xpbmcgYXNzZXRzIGFuZCBpbmNyZW1lbnRpbmcgc3RhdGUgY2hhbmdlcy4AAAAJcGxhY2VfYmlkAAAAAAAAAgAAAAAAAAAGYmlkZGVyAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAIAAAfQAAAADEF1Y3Rpb25FcnJvcg==",
        "AAAAAAAAAEpJbml0aWFsaXplcyBhbiBpbW11dGFibGUgY29uZmlndXJhdGlvbiBpbnN0YW5jZSBmb3IgdGhlIGF1Y3Rpb24gbGlmZWN5Y2xlLgAAAAAACmluaXRpYWxpemUAAAAAAAMAAAAAAAAABnNlbGxlcgAAAAAAEwAAAAAAAAAJYmlkX3Rva2VuAAAAAAAAEwAAAAAAAAAQZHVyYXRpb25fc2Vjb25kcwAAAAYAAAABAAAD6QAAAAIAAAfQAAAADEF1Y3Rpb25FcnJvcg==",
        "AAAAAAAAAFBTYWZlIG1hbnVhbCBleGl0IHN0cmF0ZWd5IGZvciBub24td2lubmluZyBiaWRkZXJzIHRvIHJlZGVlbSB0aGVpciBjYXBpdGFsIHBvb2xzLgAAAAxjbGFpbV9yZWZ1bmQAAAABAAAAAAAAAAR1c2VyAAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAMQXVjdGlvbkVycm9y",
        "AAAAAAAAADZFeHBvc2VzIHN0YXRlIHZlY3RvciBhdHRyaWJ1dGVzIGRpcmVjdGx5IHRvIGZyb250ZW5kcy4AAAAAABBnZXRfYXVjdGlvbl9pbmZvAAAAAAAAAAEAAAPpAAAH0AAAAA9BdWN0aW9uTWV0YWRhdGEAAAAH0AAAAAxBdWN0aW9uRXJyb3I=" ]),
      options
    )
  }
  public readonly fromJSON = {
    cancel: this.txFromJSON<Result<void>>,
        finalize: this.txFromJSON<Result<void>>,
        place_bid: this.txFromJSON<Result<void>>,
        initialize: this.txFromJSON<Result<void>>,
        claim_refund: this.txFromJSON<Result<void>>,
        get_auction_info: this.txFromJSON<Result<AuctionMetadata>>
  }
}