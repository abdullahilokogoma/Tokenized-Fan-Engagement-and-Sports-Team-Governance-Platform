import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

/**
 * Fan Token Contract Test Suite
 * Tests all functionality of the SIP-010 compliant fan engagement token
 */

describe("Fan Token Contract", () => {
  
  describe("Token Metadata", () => {
    it("returns correct token name", () => {
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-name",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.stringAscii("Fan Engagement Token"));
    });

    it("returns correct token symbol", () => {
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-symbol",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.stringAscii("FAN"));
    });

    it("returns correct token decimals", () => {
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-decimals",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(6));
    });

    it("returns correct token URI", () => {
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-token-uri",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.some(Cl.stringUtf8("https://fanengagement.io/token-metadata.json")));
    });
  });

  describe("Minting", () => {
    it("allows contract owner to mint tokens", () => {
      const mintAmount = 1000000; // 1 token with 6 decimals
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(mintAmount), Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
      
      // Verify balance
      const { result: balance } = simnet.callReadOnlyFn(
        "fan-token",
        "get-balance",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(balance).toBeOk(Cl.uint(mintAmount));
    });

    it("prevents non-owner from minting tokens", () => {
      const mintAmount = 1000000;
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(mintAmount), Cl.principal(wallet2)],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("prevents minting zero tokens", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(0), Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeErr(Cl.uint(102)); // ERR-INVALID-AMOUNT
    });

    it("updates total supply after minting", () => {
      const mintAmount1 = 1000000;
      const mintAmount2 = 2000000;
      
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(mintAmount1), Cl.principal(wallet1)],
        deployer
      );
      
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(mintAmount2), Cl.principal(wallet2)],
        deployer
      );
      
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-total-supply",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(mintAmount1 + mintAmount2));
    });
  });

  describe("Transfers", () => {
    beforeEach(() => {
      // Mint tokens to wallet1 for transfer tests
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(5000000), Cl.principal(wallet1)],
        deployer
      );
    });

    it("allows token holder to transfer tokens", () => {
      const transferAmount = 1000000;
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(transferAmount),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.none()
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
      
      // Verify sender balance decreased
      const { result: senderBalance } = simnet.callReadOnlyFn(
        "fan-token",
        "get-balance",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(senderBalance).toBeOk(Cl.uint(4000000));
      
      // Verify recipient balance increased
      const { result: recipientBalance } = simnet.callReadOnlyFn(
        "fan-token",
        "get-balance",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(recipientBalance).toBeOk(Cl.uint(1000000));
    });

    it("prevents transferring more than balance", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(10000000), // More than available
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.none()
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(1)); // Insufficient funds error from ft-transfer
    });

    it("prevents transferring zero tokens", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(0),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.none()
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(102)); // ERR-INVALID-AMOUNT
    });

    it("prevents transferring to self", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(1000000),
          Cl.principal(wallet1),
          Cl.principal(wallet1),
          Cl.none()
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(103)); // ERR-INVALID-RECIPIENT
    });

    it("prevents non-sender from initiating transfer", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(1000000),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.none()
        ],
        wallet3 // Different from sender
      );
      
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("handles transfer with memo", () => {
      const memo = Cl.bufferFromUtf8("Payment for services");
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(1000000),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.some(memo)
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
  });

  describe("Burning", () => {
    beforeEach(() => {
      // Mint tokens for burn tests
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(3000000), Cl.principal(wallet1)],
        deployer
      );
    });

    it("allows token holder to burn their tokens", () => {
      const burnAmount = 1000000;
      const initialSupply = 3000000;
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "burn",
        [Cl.uint(burnAmount)],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
      
      // Verify balance decreased
      const { result: balance } = simnet.callReadOnlyFn(
        "fan-token",
        "get-balance",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(balance).toBeOk(Cl.uint(initialSupply - burnAmount));
      
      // Verify total supply decreased
      const { result: supply } = simnet.callReadOnlyFn(
        "fan-token",
        "get-total-supply",
        [],
        deployer
      );
      expect(supply).toBeOk(Cl.uint(initialSupply - burnAmount));
    });

    it("prevents burning zero tokens", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "burn",
        [Cl.uint(0)],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(102)); // ERR-INVALID-AMOUNT
    });

    it("prevents burning more than balance", () => {
      const { result } = simnet.callPublicFn(
        "fan-token",
        "burn",
        [Cl.uint(10000000)], // More than available
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(1)); // Insufficient funds from ft-burn
    });
  });

  describe("Token URI Management", () => {
    it("allows owner to update token URI", () => {
      const newUri = "https://newuri.example.com/metadata.json";
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "set-token-uri",
        [Cl.stringUtf8(newUri)],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
      
      // Verify URI updated
      const { result: uri } = simnet.callReadOnlyFn(
        "fan-token",
        "get-token-uri",
        [],
        deployer
      );
      expect(uri).toBeOk(Cl.some(Cl.stringUtf8(newUri)));
    });

    it("prevents non-owner from updating token URI", () => {
      const newUri = "https://malicious.example.com/metadata.json";
      
      const { result } = simnet.callPublicFn(
        "fan-token",
        "set-token-uri",
        [Cl.stringUtf8(newUri)],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("Balance Queries", () => {
    it("returns zero balance for accounts with no tokens", () => {
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-balance",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(0));
    });

    it("returns correct balance after multiple operations", () => {
      // Mint
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(5000000), Cl.principal(wallet1)],
        deployer
      );
      
      // Transfer out
      simnet.callPublicFn(
        "fan-token",
        "transfer",
        [
          Cl.uint(2000000),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.none()
        ],
        wallet1
      );
      
      // Burn
      simnet.callPublicFn(
        "fan-token",
        "burn",
        [Cl.uint(1000000)],
        wallet1
      );
      
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-balance",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(2000000)); // 5M - 2M - 1M
    });
  });

  describe("Total Supply", () => {
    it("returns zero supply initially", () => {
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-total-supply",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(0));
    });

    it("tracks total supply correctly across operations", () => {
      // Mint to wallet1
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(3000000), Cl.principal(wallet1)],
        deployer
      );
      
      // Mint to wallet2
      simnet.callPublicFn(
        "fan-token",
        "mint",
        [Cl.uint(2000000), Cl.principal(wallet2)],
        deployer
      );
      
      // Burn from wallet1
      simnet.callPublicFn(
        "fan-token",
        "burn",
        [Cl.uint(500000)],
        wallet1
      );
      
      const { result } = simnet.callReadOnlyFn(
        "fan-token",
        "get-total-supply",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(4500000)); // 3M + 2M - 0.5M
    });
  });
});
