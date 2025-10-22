;; title: fan-token
;; version: 1.0.0
;; summary: SIP-010 compliant fungible token for fan engagement and governance
;; description: This contract implements a fungible token that represents fan membership
;;              and engagement level. Tokens are used for governance voting and rewards.

;; traits
;; SIP-010 compliant fungible token interface
;; Note: External trait implementation would be added for mainnet deployment

;; token definitions
(define-fungible-token fan-token)

;; constants
(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-INSUFFICIENT-BALANCE (err u101))
(define-constant ERR-INVALID-AMOUNT (err u102))
(define-constant ERR-INVALID-RECIPIENT (err u103))

;; Token metadata constants
(define-constant TOKEN-NAME "Fan Engagement Token")
(define-constant TOKEN-SYMBOL "FAN")
(define-constant TOKEN-DECIMALS u6)
(define-constant TOKEN-URI u"https://fanengagement.io/token-metadata.json")

;; data vars
(define-data-var token-uri (optional (string-utf8 256)) (some u"https://fanengagement.io/token-metadata.json"))

;; data maps
;; None required - balances are tracked by the fungible-token primitive

;; public functions

;; @desc Transfer tokens from sender to recipient
;; @param amount: amount of tokens to transfer (in micro-tokens)
;; @param sender: principal sending the tokens
;; @param recipient: principal receiving the tokens
;; @param memo: optional memo buffer
;; @returns (response bool uint) - success or error code
(define-public (transfer (amount uint) (sender principal) (recipient principal) (memo (optional (buff 34))))
  (begin
    ;; Validate sender is tx-sender
    (asserts! (is-eq tx-sender sender) ERR-NOT-AUTHORIZED)
    ;; Validate amount is greater than zero
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    ;; Validate recipient is not sender
    (asserts! (not (is-eq sender recipient)) ERR-INVALID-RECIPIENT)
    ;; Execute transfer
    (try! (ft-transfer? fan-token amount sender recipient))
    ;; Print memo if provided
    (match memo to-print (print to-print) 0x)
    (ok true)
  )
)

;; @desc Mint new tokens (only contract owner)
;; @param amount: amount of tokens to mint
;; @param recipient: principal receiving the minted tokens
;; @returns (response bool uint) - success or error code
(define-public (mint (amount uint) (recipient principal))
  (begin
    ;; Only contract owner can mint
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    ;; Validate amount is greater than zero
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    ;; Mint tokens
    (try! (ft-mint? fan-token amount recipient))
    (ok true)
  )
)

;; @desc Burn tokens from sender's balance
;; @param amount: amount of tokens to burn
;; @returns (response bool uint) - success or error code
(define-public (burn (amount uint))
  (begin
    ;; Validate amount is greater than zero
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    ;; Burn tokens from sender
    (try! (ft-burn? fan-token amount tx-sender))
    (ok true)
  )
)

;; @desc Set token URI (only contract owner)
;; @param new-uri: new URI for token metadata
;; @returns (response bool uint) - success or error code
(define-public (set-token-uri (new-uri (string-utf8 256)))
  (begin
    ;; Only contract owner can update URI
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (ok (var-set token-uri (some new-uri)))
  )
)

;; read only functions

;; @desc Get token name
;; @returns (response (string-ascii 32) uint) - token name
(define-read-only (get-name)
  (ok TOKEN-NAME)
)

;; @desc Get token symbol
;; @returns (response (string-ascii 10) uint) - token symbol
(define-read-only (get-symbol)
  (ok TOKEN-SYMBOL)
)

;; @desc Get token decimals
;; @returns (response uint uint) - number of decimals
(define-read-only (get-decimals)
  (ok TOKEN-DECIMALS)
)

;; @desc Get balance of a principal
;; @param account: principal to check balance for
;; @returns (response uint uint) - token balance
(define-read-only (get-balance (account principal))
  (ok (ft-get-balance fan-token account))
)

;; @desc Get total supply of tokens
;; @returns (response uint uint) - total token supply
(define-read-only (get-total-supply)
  (ok (ft-get-supply fan-token))
)

;; @desc Get token URI
;; @returns (response (optional (string-utf8 256)) uint) - token URI
(define-read-only (get-token-uri)
  (ok (var-get token-uri))
)

;; private functions
;; None required for this implementation

