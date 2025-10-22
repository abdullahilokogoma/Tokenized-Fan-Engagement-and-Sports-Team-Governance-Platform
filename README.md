# Tokenized Fan Engagement and Sports Team Governance Platform

A blockchain-based platform built on the Stacks blockchain that enables sports fans to engage with their favorite teams through tokenization and participate in team governance decisions through a transparent, decentralized voting system.

## Overview

This platform revolutionizes the relationship between sports teams and their fans by providing:

- **Fan Tokens**: Digital tokens representing fan membership and engagement level
- **Democratic Governance**: Token-weighted voting system for team decisions
- **Engagement Rewards**: Incentivize fan participation and loyalty
- **Digital Collectibles**: NFTs commemorating special moments and achievements

## Architecture

The platform consists of four independent smart contracts:

### 1. Fan Token Contract (`fan-token.clar`)
A SIP-010 compliant fungible token that serves as the primary currency for fan engagement and governance participation.

**Features:**
- Standard token operations (transfer, balance inquiry)
- Controlled minting by contract owner
- Integration with governance voting power
- Used for reward distribution

### 2. Team Governance Contract (`team-governance.clar`)
Manages the democratic decision-making process for team-related proposals.

**Features:**
- Proposal creation with customizable parameters
- Token-weighted voting mechanism
- Vote tracking (for/against/abstain)
- Quorum requirements
- Automatic proposal status management
- Execution of passed proposals

### 3. Engagement Rewards Contract (`engagement-rewards.clar`)
Incentivizes fan participation through a comprehensive reward system.

**Features:**
- Activity tracking and validation
- Reward pool management
- Merit-based reward distribution
- Claiming mechanism with eligibility checks
- Admin controls for reward pool funding

### 4. Fan NFT Contract (`fan-nft.clar`)
A SIP-009 compliant NFT contract for creating unique digital collectibles representing special moments.

**Features:**
- Mint commemorative NFTs for special events
- Ownership tracking and transfers
- Metadata support for rich media content
- Admin-controlled minting for authenticity

## Technical Stack

- **Blockchain**: Stacks
- **Smart Contract Language**: Clarity
- **Development Framework**: Clarinet
- **Token Standards**: SIP-010 (Fungible), SIP-009 (Non-Fungible)

## Prerequisites

- [Clarinet](https://docs.hiro.so/clarinet) v3.4.0 or higher
- [Node.js](https://nodejs.org/) v16+ (for testing utilities)
- Git

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd Tokenized-Fan-Engagement-and-Sports-Team-Governance-Platform
```

2. Install dependencies:
```bash
clarinet check
```

3. Run tests:
```bash
clarinet test
```

## Project Structure

```
.
├── contracts/              # Clarity smart contracts
│   ├── fan-token.clar
│   ├── team-governance.clar
│   ├── engagement-rewards.clar
│   └── fan-nft.clar
├── tests/                  # Contract test suites
│   ├── fan-token_test.ts
│   ├── team-governance_test.ts
│   ├── engagement-rewards_test.ts
│   └── fan-nft_test.ts
├── settings/               # Network configurations
├── Clarinet.toml          # Clarinet configuration
└── README.md
```

## Usage

### Fan Tokens

Fans receive tokens through:
- Initial distribution events
- Engagement rewards
- Secondary market purchases

Token holders can:
- Vote on governance proposals
- Claim engagement rewards
- Transfer tokens to other fans

### Governance Proposals

Creating a proposal:
```clarity
(contract-call? .team-governance create-proposal 
  "Proposal Title"
  "Detailed description"
  u100)  ;; voting period in blocks
```

Voting on proposals:
```clarity
(contract-call? .team-governance cast-vote 
  u1      ;; proposal-id
  true)   ;; vote (true = for, false = against)
```

### Engagement Rewards

Teams reward fans for:
- Attendance at events
- Social media engagement
- Community contributions
- Long-term loyalty

Claiming rewards:
```clarity
(contract-call? .engagement-rewards claim-reward 
  u1000)  ;; activity-score
```

### Fan NFTs

Minting commemorative NFTs for:
- Championship victories
- Historic moments
- Player milestones
- Fan achievements

## Development

### Running Tests

```bash
# Run all tests
clarinet test

# Run specific test file
clarinet test tests/fan-token_test.ts
```

### Checking Contracts

```bash
# Validate all contracts
clarinet check

# Check specific contract
clarinet check contracts/fan-token.clar
```

### Console Testing

```bash
# Start Clarinet console
clarinet console

# Interact with contracts in REPL
```

## Security Considerations

- All contracts implement comprehensive input validation
- Token operations include proper authorization checks
- Governance voting prevents double-voting
- NFT minting is restricted to authorized administrators
- Reward claims are validated against activity proofs

## Gas Optimization

Contracts are optimized for gas efficiency:
- Minimal storage operations
- Efficient data structures
- Optimized read-only functions
- Batched operations where applicable

## Testing

Each contract includes comprehensive test coverage:
- Unit tests for all public functions
- Edge case validation
- Security scenario testing
- Integration testing
- Gas cost analysis

## Deployment

### Testnet Deployment

```bash
clarinet deployments generate --testnet
clarinet deployments apply -p testnet
```

### Mainnet Deployment

```bash
clarinet deployments generate --mainnet
clarinet deployments apply -p mainnet
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License

## Support

For questions and support:
- Create an issue in the repository
- Join our community Discord
- Read the [Stacks documentation](https://docs.stacks.co)

## Acknowledgments

- Stacks Foundation for blockchain infrastructure
- Hiro Systems for development tools
- Community contributors

---

**Note**: This is a demonstration project showcasing Stacks blockchain capabilities. Always perform thorough security audits before deploying to mainnet.
