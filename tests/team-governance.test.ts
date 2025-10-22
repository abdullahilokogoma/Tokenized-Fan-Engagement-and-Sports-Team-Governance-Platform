import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

/**
 * Team Governance Contract Test Suite
 */

describe("Team Governance Contract", () => {
  
  beforeEach(() => {
    // Mint tokens for testing governance
    simnet.callPublicFn("fan-token", "mint", [Cl.uint(5000000), Cl.principal(wallet1)], deployer);
    simnet.callPublicFn("fan-token", "mint", [Cl.uint(3000000), Cl.principal(wallet2)], deployer);
    simnet.callPublicFn("fan-token", "mint", [Cl.uint(2000000), Cl.principal(wallet3)], deployer);
  });

  describe("Proposal Creation", () => {
    it("allows token holders to create proposals", () => {
      const { result } = simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Test Proposal"), Cl.stringUtf8("Test description"), Cl.uint(100)],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("prevents users without tokens from creating proposals", () => {
      const wallet4 = accounts.get("wallet_4")!;
      const { result } = simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Test"), Cl.stringUtf8("Test"), Cl.uint(100)],
        wallet4
      );
      expect(result).toBeErr(Cl.uint(207)); // ERR-INSUFFICIENT-VOTING-POWER
    });

    it("validates voting period duration", () => {
      const { result } = simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Test"), Cl.stringUtf8("Test"), Cl.uint(0)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(208)); // ERR-INVALID-DURATION
    });
  });

  describe("Voting", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Vote Test"), Cl.stringUtf8("Test"), Cl.uint(100)],
        wallet1
      );
    });

    it("allows token holders to vote", () => {
      const { result } = simnet.callPublicFn(
        "team-governance",
        "cast-vote",
        [Cl.uint(1), Cl.bool(true)],
        wallet2
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("prevents double voting", () => {
      simnet.callPublicFn("team-governance", "cast-vote", [Cl.uint(1), Cl.bool(true)], wallet2);
      const { result } = simnet.callPublicFn(
        "team-governance",
        "cast-vote",
        [Cl.uint(1), Cl.bool(false)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(203)); // ERR-ALREADY-VOTED
    });

    it("allows abstain votes", () => {
      const { result } = simnet.callPublicFn(
        "team-governance",
        "cast-abstain-vote",
        [Cl.uint(1)],
        wallet3
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("records vote with correct voting power", () => {
      simnet.callPublicFn("team-governance", "cast-vote", [Cl.uint(1), Cl.bool(true)], wallet1);
      const { result } = simnet.callReadOnlyFn(
        "team-governance",
        "get-vote",
        [Cl.uint(1), Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeSome(Cl.tuple({ vote: Cl.bool(true), abstain: Cl.bool(false), "voting-power": Cl.uint(5000000) }));
    });
  });

  describe("Proposal Finalization", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Finalize Test"), Cl.stringUtf8("Test"), Cl.uint(5)],
        wallet1
      );
      simnet.callPublicFn("team-governance", "cast-vote", [Cl.uint(1), Cl.bool(true)], wallet1);
      simnet.callPublicFn("team-governance", "cast-vote", [Cl.uint(1), Cl.bool(true)], wallet2);
    });

    it("finalizes passed proposals", () => {
      simnet.mineEmptyBlocks(10);
      const { result } = simnet.callPublicFn(
        "team-governance",
        "finalize-proposal",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("prevents finalization before voting ends", () => {
      const { result } = simnet.callPublicFn(
        "team-governance",
        "finalize-proposal",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(202)); // ERR-VOTING-CLOSED
    });
  });

  describe("Proposal Execution", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Execute Test"), Cl.stringUtf8("Test"), Cl.uint(5)],
        wallet1
      );
      simnet.callPublicFn("team-governance", "cast-vote", [Cl.uint(1), Cl.bool(true)], wallet1);
      simnet.callPublicFn("team-governance", "cast-vote", [Cl.uint(1), Cl.bool(true)], wallet2);
      simnet.mineEmptyBlocks(10);
      simnet.callPublicFn("team-governance", "finalize-proposal", [Cl.uint(1)], deployer);
    });

    it("executes passed proposals", () => {
      const { result } = simnet.callPublicFn(
        "team-governance",
        "execute-proposal",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("prevents double execution", () => {
      simnet.callPublicFn("team-governance", "execute-proposal", [Cl.uint(1)], deployer);
      const { result } = simnet.callPublicFn(
        "team-governance",
        "execute-proposal",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(205)); // ERR-PROPOSAL-NOT-PASSED (status changed to executed)
    });
  });

  describe("Read-Only Functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "team-governance",
        "create-proposal",
        [Cl.stringUtf8("Read Test"), Cl.stringUtf8("Description"), Cl.uint(100)],
        wallet1
      );
    });


    it("returns proposal count", () => {
      const { result } = simnet.callReadOnlyFn(
        "team-governance",
        "get-proposal-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("checks if proposal is active", () => {
      const { result } = simnet.callReadOnlyFn(
        "team-governance",
        "is-proposal-active",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });
  });
});
