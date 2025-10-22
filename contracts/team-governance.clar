;; title: team-governance
;; version: 1.0.0
;; summary: Governance contract for fan-driven team decision making
;; description: This contract enables token-weighted voting on team proposals.
;;              Fans can create proposals, vote based on their token holdings,
;;              and execute approved proposals democratically.

;; traits
;; None required

;; token definitions
;; None - uses external fan-token contract

;; constants
;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-PROPOSAL-NOT-FOUND (err u201))
(define-constant ERR-VOTING-CLOSED (err u202))
(define-constant ERR-ALREADY-VOTED (err u203))
(define-constant ERR-INVALID-VOTE (err u204))
(define-constant ERR-PROPOSAL-NOT-PASSED (err u205))
(define-constant ERR-PROPOSAL-ALREADY-EXECUTED (err u206))
(define-constant ERR-INSUFFICIENT-VOTING-POWER (err u207))
(define-constant ERR-INVALID-DURATION (err u208))

;; Governance parameters
(define-constant MIN-PROPOSAL-THRESHOLD u1000000) ;; 1 token with 6 decimals
(define-constant MIN-QUORUM-PERCENTAGE u10) ;; 10% of total supply
(define-constant MAX-VOTING-PERIOD u144) ;; ~1 day in blocks

;; Contract owner
(define-constant CONTRACT-OWNER tx-sender)

;; Proposal statuses
(define-constant STATUS-ACTIVE u0)
(define-constant STATUS-PASSED u1)
(define-constant STATUS-REJECTED u2)
(define-constant STATUS-EXECUTED u3)

;; data vars
(define-data-var proposal-counter uint u0)

;; data maps
;; Proposal data structure
(define-map proposals
  { proposal-id: uint }
  {
    proposer: principal,
    title: (string-utf8 256),
    description: (string-utf8 1024),
    start-block: uint,
    end-block: uint,
    votes-for: uint,
    votes-against: uint,
    votes-abstain: uint,
    status: uint,
    executed: bool
  }
)

;; Track who voted on which proposal
(define-map votes
  { proposal-id: uint, voter: principal }
  { vote: bool, abstain: bool, voting-power: uint }
)

;; public functions

;; @desc Create a new governance proposal
;; @param title: proposal title (max 256 chars)
;; @param description: detailed proposal description (max 1024 chars)
;; @param voting-period: duration in blocks (max MAX-VOTING-PERIOD)
;; @returns (response uint uint) - proposal ID or error
(define-public (create-proposal (title (string-utf8 256)) (description (string-utf8 1024)) (voting-period uint))
  (let
    (
      (proposal-id (+ (var-get proposal-counter) u1))
      (proposer-balance (unwrap-panic (contract-call? .fan-token get-balance tx-sender)))
      (current-block stacks-block-height)
    )
    ;; Check proposer has minimum tokens
    (asserts! (>= proposer-balance MIN-PROPOSAL-THRESHOLD) ERR-INSUFFICIENT-VOTING-POWER)
    ;; Check voting period is valid
    (asserts! (and (> voting-period u0) (<= voting-period MAX-VOTING-PERIOD)) ERR-INVALID-DURATION)
    
    ;; Create proposal
    (map-set proposals
      { proposal-id: proposal-id }
      {
        proposer: tx-sender,
        title: title,
        description: description,
        start-block: current-block,
        end-block: (+ current-block voting-period),
        votes-for: u0,
        votes-against: u0,
        votes-abstain: u0,
        status: STATUS-ACTIVE,
        executed: false
      }
    )
    
    ;; Update counter
    (var-set proposal-counter proposal-id)
    (ok proposal-id)
  )
)

;; @desc Cast a vote on an active proposal
;; @param proposal-id: ID of the proposal to vote on
;; @param vote-for: true for "for", false for "against"
;; @returns (response bool uint) - success or error
(define-public (cast-vote (proposal-id uint) (vote-for bool))
  (let
    (
      (proposal (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
      (voter-balance (unwrap-panic (contract-call? .fan-token get-balance tx-sender)))
    )
    ;; Check proposal is active and voting is open
    (asserts! (is-eq (get status proposal) STATUS-ACTIVE) ERR-VOTING-CLOSED)
    (asserts! (<= stacks-block-height (get end-block proposal)) ERR-VOTING-CLOSED)
    ;; Check voter hasn't already voted
    (asserts! (is-none (map-get? votes { proposal-id: proposal-id, voter: tx-sender })) ERR-ALREADY-VOTED)
    ;; Require minimum balance to vote
    (asserts! (> voter-balance u0) ERR-INSUFFICIENT-VOTING-POWER)
    
    ;; Record vote
    (map-set votes
      { proposal-id: proposal-id, voter: tx-sender }
      { vote: vote-for, abstain: false, voting-power: voter-balance }
    )
    
    ;; Update proposal vote counts
    (if vote-for
      (map-set proposals
        { proposal-id: proposal-id }
        (merge proposal { votes-for: (+ (get votes-for proposal) voter-balance) })
      )
      (map-set proposals
        { proposal-id: proposal-id }
        (merge proposal { votes-against: (+ (get votes-against proposal) voter-balance) })
      )
    )
    
    (ok true)
  )
)

;; @desc Cast an abstain vote on an active proposal
;; @param proposal-id: ID of the proposal
;; @returns (response bool uint) - success or error
(define-public (cast-abstain-vote (proposal-id uint))
  (let
    (
      (proposal (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
      (voter-balance (unwrap-panic (contract-call? .fan-token get-balance tx-sender)))
    )
    ;; Check proposal is active and voting is open
    (asserts! (is-eq (get status proposal) STATUS-ACTIVE) ERR-VOTING-CLOSED)
    (asserts! (<= stacks-block-height (get end-block proposal)) ERR-VOTING-CLOSED)
    ;; Check voter hasn't already voted
    (asserts! (is-none (map-get? votes { proposal-id: proposal-id, voter: tx-sender })) ERR-ALREADY-VOTED)
    ;; Require minimum balance
    (asserts! (> voter-balance u0) ERR-INSUFFICIENT-VOTING-POWER)
    
    ;; Record abstain vote
    (map-set votes
      { proposal-id: proposal-id, voter: tx-sender }
      { vote: false, abstain: true, voting-power: voter-balance }
    )
    
    ;; Update proposal abstain count
    (map-set proposals
      { proposal-id: proposal-id }
      (merge proposal { votes-abstain: (+ (get votes-abstain proposal) voter-balance) })
    )
    
    (ok true)
  )
)

;; @desc Finalize a proposal after voting period ends
;; @param proposal-id: ID of the proposal to finalize
;; @returns (response bool uint) - success or error
(define-public (finalize-proposal (proposal-id uint))
  (let
    (
      (proposal (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
      (total-supply (unwrap-panic (contract-call? .fan-token get-total-supply)))
      (total-votes (+ (+ (get votes-for proposal) (get votes-against proposal)) (get votes-abstain proposal)))
      (quorum-required (/ (* total-supply MIN-QUORUM-PERCENTAGE) u100))
    )
    ;; Check voting period has ended
    (asserts! (> stacks-block-height (get end-block proposal)) ERR-VOTING-CLOSED)
    ;; Check proposal is still active
    (asserts! (is-eq (get status proposal) STATUS-ACTIVE) ERR-VOTING-CLOSED)
    
    ;; Determine if proposal passed
    (let
      (
        (new-status
          (if (and 
                (>= total-votes quorum-required)
                (> (get votes-for proposal) (get votes-against proposal)))
            STATUS-PASSED
            STATUS-REJECTED
          )
        )
      )
      ;; Update proposal status
      (map-set proposals
        { proposal-id: proposal-id }
        (merge proposal { status: new-status })
      )
      (ok (is-eq new-status STATUS-PASSED))
    )
  )
)

;; @desc Execute a passed proposal (placeholder for actual execution logic)
;; @param proposal-id: ID of the proposal to execute
;; @returns (response bool uint) - success or error
(define-public (execute-proposal (proposal-id uint))
  (let
    (
      (proposal (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
    )
    ;; Check proposal has passed
    (asserts! (is-eq (get status proposal) STATUS-PASSED) ERR-PROPOSAL-NOT-PASSED)
    ;; Check not already executed
    (asserts! (not (get executed proposal)) ERR-PROPOSAL-ALREADY-EXECUTED)
    
    ;; Mark as executed
    (map-set proposals
      { proposal-id: proposal-id }
      (merge proposal { executed: true, status: STATUS-EXECUTED })
    )
    
    ;; Actual execution logic would go here
    ;; For now, just return success
    (ok true)
  )
)

;; read only functions

;; @desc Get proposal details
;; @param proposal-id: ID of the proposal
;; @returns (response proposal-data uint) - proposal details or error
(define-read-only (get-proposal (proposal-id uint))
  (ok (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
)

;; @desc Get vote details for a voter on a proposal
;; @param proposal-id: ID of the proposal
;; @param voter: principal of the voter
;; @returns (optional vote-data) - vote details if exists
(define-read-only (get-vote (proposal-id uint) (voter principal))
  (map-get? votes { proposal-id: proposal-id, voter: voter })
)

;; @desc Get total number of proposals
;; @returns uint - total proposal count
(define-read-only (get-proposal-count)
  (ok (var-get proposal-counter))
)

;; @desc Check if a voter has voted on a proposal
;; @param proposal-id: ID of the proposal
;; @param voter: principal of the voter
;; @returns bool - true if voted, false otherwise
(define-read-only (has-voted (proposal-id uint) (voter principal))
  (is-some (map-get? votes { proposal-id: proposal-id, voter: voter }))
)

;; @desc Get voting results for a proposal
;; @param proposal-id: ID of the proposal
;; @returns (response vote-results uint) - vote tallies or error
(define-read-only (get-voting-results (proposal-id uint))
  (let
    (
      (proposal (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
    )
    (ok {
      votes-for: (get votes-for proposal),
      votes-against: (get votes-against proposal),
      votes-abstain: (get votes-abstain proposal),
      total-votes: (+ (+ (get votes-for proposal) (get votes-against proposal)) (get votes-abstain proposal)),
      status: (get status proposal)
    })
  )
)

;; @desc Check if proposal is active and can accept votes
;; @param proposal-id: ID of the proposal
;; @returns (response bool uint) - true if active, error otherwise
(define-read-only (is-proposal-active (proposal-id uint))
  (let
    (
      (proposal (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-PROPOSAL-NOT-FOUND))
    )
    (ok (and 
      (is-eq (get status proposal) STATUS-ACTIVE)
      (<= stacks-block-height (get end-block proposal))
    ))
  )
)

;; private functions
;; None required for this implementation

