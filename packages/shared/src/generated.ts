//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// CcipAdapter
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x1367910C067401668B3EF5c9d87f0666efbc0E3b)
 */
export const ccipAdapterAbi = [
  {
    type: 'constructor',
    inputs: [
      { name: 'router', internalType: 'address', type: 'address' },
      { name: 'engine', internalType: 'address', type: 'address' },
      { name: 'safe', internalType: 'address', type: 'address' },
      { name: 'escrow', internalType: 'address', type: 'address' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ENGINE',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ESCROW',
    outputs: [{ name: '', internalType: 'contract IEscrow', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'SAFE',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'message',
        internalType: 'struct Client.Any2EVMMessage',
        type: 'tuple',
        components: [
          { name: 'messageId', internalType: 'bytes32', type: 'bytes32' },
          {
            name: 'sourceChainSelector',
            internalType: 'uint64',
            type: 'uint64',
          },
          { name: 'sender', internalType: 'bytes', type: 'bytes' },
          { name: 'data', internalType: 'bytes', type: 'bytes' },
          {
            name: 'destTokenAmounts',
            internalType: 'struct Client.EVMTokenAmount[]',
            type: 'tuple[]',
            components: [
              { name: 'token', internalType: 'address', type: 'address' },
              { name: 'amount', internalType: 'uint256', type: 'uint256' },
            ],
          },
        ],
      },
    ],
    name: 'ccipReceive',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'counterpart',
    outputs: [
      {
        name: 'lane',
        internalType: 'struct ICcipEndpoint.Counterpart',
        type: 'tuple',
        components: [
          { name: 'receiver', internalType: 'address', type: 'address' },
          { name: 'gasLimit', internalType: 'uint32', type: 'uint32' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'getRouter',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'isLanePaused',
    outputs: [{ name: 'paused', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'laneAvailable',
    outputs: [{ name: 'available', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'laneCap',
    outputs: [
      {
        name: 'state',
        internalType: 'struct LaneBucket',
        type: 'tuple',
        components: [
          { name: 'capacity', internalType: 'uint256', type: 'uint256' },
          { name: 'ratePerSecond', internalType: 'uint256', type: 'uint256' },
          { name: 'available', internalType: 'uint256', type: 'uint256' },
          { name: 'lastUpdate', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'capacity', internalType: 'uint256', type: 'uint256' },
      { name: 'ratePerSecond', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'lowerLaneCap',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'pauseLane',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'quotePayout',
    outputs: [{ name: 'fee', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payer', internalType: 'address', type: 'address' },
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'quoteRefund',
    outputs: [{ name: 'fee', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'sendPayout',
    outputs: [{ name: 'messageId', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payer', internalType: 'address', type: 'address' },
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'sendRefund',
    outputs: [{ name: 'messageId', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'receiver', internalType: 'address', type: 'address' },
      { name: 'gasLimit', internalType: 'uint32', type: 'uint32' },
    ],
    name: 'setCounterpart',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'capacity', internalType: 'uint256', type: 'uint256' },
      { name: 'ratePerSecond', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'setLaneCap',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'interfaceId', internalType: 'bytes4', type: 'bytes4' }],
    name: 'supportsInterface',
    outputs: [{ name: '', internalType: 'bool', type: 'bool' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'unpauseLane',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'receiver',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'gasLimit',
        internalType: 'uint32',
        type: 'uint32',
        indexed: false,
      },
    ],
    name: 'CounterpartSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'capacity',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'ratePerSecond',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'LaneCapSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
    ],
    name: 'LanePaused',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
    ],
    name: 'LaneUnpaused',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'sourceChain',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'payer',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'holdReason',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
    ],
    name: 'PaymentReceived',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'paymentId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'payee',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      { name: 'fee', internalType: 'uint256', type: 'uint256', indexed: false },
    ],
    name: 'PayoutSent',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'payer',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      { name: 'fee', internalType: 'uint256', type: 'uint256', indexed: false },
    ],
    name: 'RefundSent',
  },
  { type: 'error', inputs: [], name: 'FeeRefundFailed' },
  {
    type: 'error',
    inputs: [
      { name: 'sent', internalType: 'uint256', type: 'uint256' },
      { name: 'required', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'InsufficientFee',
  },
  {
    type: 'error',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'InvalidCounterpart',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'InvalidLaneCap',
  },
  { type: 'error', inputs: [], name: 'InvalidPayout' },
  {
    type: 'error',
    inputs: [{ name: 'router', internalType: 'address', type: 'address' }],
    name: 'InvalidRouter',
  },
  {
    type: 'error',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'LaneIsPaused',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotEscrow',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotLaneAdmin',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotLaneGuardian',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotSafe',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'NotTightening',
  },
  { type: 'error', inputs: [], name: 'ReentrancyGuardReentrantCall' },
  {
    type: 'error',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'SafeERC20FailedOperation',
  },
  {
    type: 'error',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'UnknownLane',
  },
  {
    type: 'error',
    inputs: [
      { name: 'sourceChain', internalType: 'uint64', type: 'uint64' },
      { name: 'sender', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'UnknownSender',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x1367910C067401668B3EF5c9d87f0666efbc0E3b)
 */
export const ccipAdapterAddress = {
  31337: '0x70e0bA845a1A0F2DA3359C97E0285013525FFC49',
  11155111: '0x1367910C067401668B3EF5c9d87f0666efbc0E3b',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x1367910C067401668B3EF5c9d87f0666efbc0E3b)
 */
export const ccipAdapterConfig = {
  address: ccipAdapterAddress,
  abi: ccipAdapterAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// CcipBnm
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x88A2d74F47a237a62e7A51cdDa67270CE381555e)
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xFd57b4ddBf88a4e07fF4e34C487b99af2Fe82a05)
 */
export const ccipBnmAbi = [
  {
    type: 'event',
    inputs: [
      { name: 'owner', type: 'address', indexed: true },
      { name: 'spender', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    name: 'Approval',
  },
  {
    type: 'event',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    name: 'Transfer',
  },
  {
    type: 'function',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    name: 'allowance',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'decimals',
    outputs: [{ type: 'uint8' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'name',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'symbol',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'totalSupply',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transfer',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'sender', type: 'address' },
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transferFrom',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
] as const

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x88A2d74F47a237a62e7A51cdDa67270CE381555e)
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xFd57b4ddBf88a4e07fF4e34C487b99af2Fe82a05)
 */
export const ccipBnmAddress = {
  31337: '0x8A791620dd6260079BF849Dc5567aDC3F2FdC318',
  84532: '0x88A2d74F47a237a62e7A51cdDa67270CE381555e',
  11155111: '0xFd57b4ddBf88a4e07fF4e34C487b99af2Fe82a05',
} as const

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x88A2d74F47a237a62e7A51cdDa67270CE381555e)
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xFd57b4ddBf88a4e07fF4e34C487b99af2Fe82a05)
 */
export const ccipBnmConfig = {
  address: ccipBnmAddress,
  abi: ccipBnmAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// Escrow
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x38F49Def203c105c1F2D58c09d61236874F12E0A)
 */
export const escrowAbi = [
  {
    type: 'constructor',
    inputs: [
      {
        name: 'engine',
        internalType: 'contract IPolicyEngine',
        type: 'address',
      },
      {
        name: 'registry',
        internalType: 'contract IInvoiceRegistry',
        type: 'address',
      },
      { name: 'safe', internalType: 'address', type: 'address' },
      {
        name: 'sanctions',
        internalType: 'contract ISanctionsList',
        type: 'address',
      },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'DECISION_TYPEHASH',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ENGINE',
    outputs: [
      { name: '', internalType: 'contract IPolicyEngine', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'LOCAL_CHAIN',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'REGISTRY',
    outputs: [
      { name: '', internalType: 'contract IInvoiceRegistry', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'SAFE',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'SANCTIONS',
    outputs: [
      { name: '', internalType: 'contract ISanctionsList', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'SANCTIONS_GAS_LIMIT',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'VERDICT_TIMEOUT',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'accounted',
    outputs: [{ name: 'amount', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'decision',
        internalType: 'struct IEscrow.Decision',
        type: 'tuple',
        components: [
          { name: 'entryId', internalType: 'uint256', type: 'uint256' },
          {
            name: 'action',
            internalType: 'enum IEscrow.DecisionAction',
            type: 'uint8',
          },
          { name: 'detail', internalType: 'bytes32', type: 'bytes32' },
          { name: 'checker', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'payer', internalType: 'address', type: 'address' },
      { name: 'signature', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'assignUnmatched',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'salt', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'authorizationNonce',
    outputs: [{ name: 'nonce', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'claimRefund',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'decision',
        internalType: 'struct IEscrow.Decision',
        type: 'tuple',
        components: [
          { name: 'entryId', internalType: 'uint256', type: 'uint256' },
          {
            name: 'action',
            internalType: 'enum IEscrow.DecisionAction',
            type: 'uint8',
          },
          { name: 'detail', internalType: 'bytes32', type: 'bytes32' },
          { name: 'checker', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
      { name: 'signature', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'clear',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'decision',
        internalType: 'struct IEscrow.Decision',
        type: 'tuple',
        components: [
          { name: 'entryId', internalType: 'uint256', type: 'uint256' },
          {
            name: 'action',
            internalType: 'enum IEscrow.DecisionAction',
            type: 'uint8',
          },
          { name: 'detail', internalType: 'bytes32', type: 'bytes32' },
          { name: 'checker', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    name: 'decisionDigest',
    outputs: [{ name: 'digest', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'eip712Domain',
    outputs: [
      { name: 'fields', internalType: 'bytes1', type: 'bytes1' },
      { name: 'name', internalType: 'string', type: 'string' },
      { name: 'version', internalType: 'string', type: 'string' },
      { name: 'chainId', internalType: 'uint256', type: 'uint256' },
      { name: 'verifyingContract', internalType: 'address', type: 'address' },
      { name: 'salt', internalType: 'bytes32', type: 'bytes32' },
      { name: 'extensions', internalType: 'uint256[]', type: 'uint256[]' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'entryCount',
    outputs: [{ name: 'count', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'expireVerdict',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'freeze',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'getEntry',
    outputs: [
      {
        name: 'entry',
        internalType: 'struct IEscrow.Entry',
        type: 'tuple',
        components: [
          { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
          { name: 'payer', internalType: 'address', type: 'address' },
          { name: 'sourceChain', internalType: 'uint64', type: 'uint64' },
          { name: 'createdAt', internalType: 'uint64', type: 'uint64' },
          {
            name: 'state',
            internalType: 'enum IEscrow.EntryState',
            type: 'uint8',
          },
          { name: 'countsToInvoice', internalType: 'bool', type: 'bool' },
          { name: 'frozen', internalType: 'bool', type: 'bool' },
          { name: 'token', internalType: 'address', type: 'address' },
          { name: 'amount', internalType: 'uint256', type: 'uint256' },
          { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'nonce', internalType: 'uint256', type: 'uint256' }],
    name: 'invalidateNonce',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'signer', internalType: 'address', type: 'address' },
      { name: 'nonce', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'isNonceUsed',
    outputs: [{ name: 'used', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'sourceChain', internalType: 'uint64', type: 'uint64' },
      { name: 'payer', internalType: 'address', type: 'address' },
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
      { name: 'holdReason', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'onCrossChainPayment',
    outputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'payInvoice',
    outputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
      {
        name: 'authorization',
        internalType: 'struct IEscrow.Authorization',
        type: 'tuple',
        components: [
          { name: 'from', internalType: 'address', type: 'address' },
          { name: 'validAfter', internalType: 'uint256', type: 'uint256' },
          { name: 'validBefore', internalType: 'uint256', type: 'uint256' },
          { name: 'salt', internalType: 'bytes32', type: 'bytes32' },
          { name: 'v', internalType: 'uint8', type: 'uint8' },
          { name: 'r', internalType: 'bytes32', type: 'bytes32' },
          { name: 's', internalType: 'bytes32', type: 'bytes32' },
        ],
      },
    ],
    name: 'payInvoiceWithAuthorization',
    outputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
      { name: 'deadline', internalType: 'uint256', type: 'uint256' },
      { name: 'v', internalType: 'uint8', type: 'uint8' },
      { name: 'r', internalType: 'bytes32', type: 'bytes32' },
      { name: 's', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'payInvoiceWithPermit',
    outputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'recordUnmatched',
    outputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'refundCrossChain',
    outputs: [{ name: 'messageId', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'decision',
        internalType: 'struct IEscrow.Decision',
        type: 'tuple',
        components: [
          { name: 'entryId', internalType: 'uint256', type: 'uint256' },
          {
            name: 'action',
            internalType: 'enum IEscrow.DecisionAction',
            type: 'uint8',
          },
          { name: 'detail', internalType: 'bytes32', type: 'bytes32' },
          { name: 'checker', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
      { name: 'signature', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'reject',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'entryIds', internalType: 'uint256[]', type: 'uint256[]' },
    ],
    name: 'settle',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'cleared', internalType: 'bool', type: 'bool' },
      { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'submitVerdict',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'unfreeze',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'CrossChainRefundSent',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'action',
        internalType: 'enum IEscrow.DecisionAction',
        type: 'uint8',
        indexed: false,
      },
      {
        name: 'maker',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'checker',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'Decided',
  },
  { type: 'event', anonymous: false, inputs: [], name: 'EIP712DomainChanged' },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      { name: 'frozen', internalType: 'bool', type: 'bool', indexed: false },
    ],
    name: 'EntryFrozen',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'payer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'sourceChain',
        internalType: 'uint64',
        type: 'uint64',
        indexed: false,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'EntryRecorded',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'state',
        internalType: 'enum IEscrow.EntryState',
        type: 'uint8',
        indexed: false,
      },
      {
        name: 'reason',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
    ],
    name: 'EntryStateChanged',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      { name: 'to', internalType: 'address', type: 'address', indexed: true },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'FundsReleased',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'signer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'nonce',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'NonceInvalidated',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'entryId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'clearer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      { name: 'cleared', internalType: 'bool', type: 'bool', indexed: false },
      {
        name: 'reason',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
    ],
    name: 'VerdictGiven',
  },
  {
    type: 'error',
    inputs: [{ name: 'account', internalType: 'address', type: 'address' }],
    name: 'AgentCannotDecide',
  },
  {
    type: 'error',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'CannotFreeze',
  },
  {
    type: 'error',
    inputs: [{ name: 'account', internalType: 'address', type: 'address' }],
    name: 'CheckerIsMaker',
  },
  {
    type: 'error',
    inputs: [{ name: 'deadline', internalType: 'uint64', type: 'uint64' }],
    name: 'DecisionExpired',
  },
  {
    type: 'error',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'EntryIsFrozen',
  },
  {
    type: 'error',
    inputs: [
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'from', internalType: 'enum IEscrow.EntryState', type: 'uint8' },
      { name: 'to', internalType: 'enum IEscrow.EntryState', type: 'uint8' },
    ],
    name: 'IllegalTransition',
  },
  { type: 'error', inputs: [], name: 'InvalidDecision' },
  { type: 'error', inputs: [], name: 'InvalidShortString' },
  {
    type: 'error',
    inputs: [{ name: 'signer', internalType: 'address', type: 'address' }],
    name: 'InvalidSignature',
  },
  { type: 'error', inputs: [], name: 'InvalidVerdict' },
  {
    type: 'error',
    inputs: [{ name: 'account', internalType: 'address', type: 'address' }],
    name: 'IssuerCannotDecide',
  },
  { type: 'error', inputs: [], name: 'NoAdapter' },
  {
    type: 'error',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'NoRefundAddress',
  },
  {
    type: 'error',
    inputs: [
      { name: 'signer', internalType: 'address', type: 'address' },
      { name: 'nonce', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'NonceAlreadyUsed',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotAdapter',
  },
  {
    type: 'error',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'NotAwaitingVerdict',
  },
  {
    type: 'error',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'NotMember',
  },
  {
    type: 'error',
    inputs: [
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'NotPayer',
  },
  {
    type: 'error',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'NotUnmatched',
  },
  { type: 'error', inputs: [], name: 'NothingReceived' },
  {
    type: 'error',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'NothingUnmatched',
  },
  { type: 'error', inputs: [], name: 'ReentrancyGuardReentrantCall' },
  {
    type: 'error',
    inputs: [
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'sourceChain', internalType: 'uint64', type: 'uint64' },
    ],
    name: 'RefundIsCrossChain',
  },
  {
    type: 'error',
    inputs: [{ name: 'entryId', internalType: 'uint256', type: 'uint256' }],
    name: 'RefundIsSameChain',
  },
  {
    type: 'error',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'SafeERC20FailedOperation',
  },
  {
    type: 'error',
    inputs: [{ name: 'str', internalType: 'string', type: 'string' }],
    name: 'StringTooLong',
  },
  {
    type: 'error',
    inputs: [
      { name: 'entryId', internalType: 'uint256', type: 'uint256' },
      { name: 'dueAt', internalType: 'uint64', type: 'uint64' },
    ],
    name: 'VerdictNotDue',
  },
  {
    type: 'error',
    inputs: [
      { name: 'sent', internalType: 'uint256', type: 'uint256' },
      { name: 'required', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'WrongRefundFee',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x38F49Def203c105c1F2D58c09d61236874F12E0A)
 */
export const escrowAddress = {
  31337: '0x998abeb3E57409262aE5b751f60747921B33613E',
  11155111: '0x38F49Def203c105c1F2D58c09d61236874F12E0A',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x38F49Def203c105c1F2D58c09d61236874F12E0A)
 */
export const escrowConfig = { address: escrowAddress, abi: escrowAbi } as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// InvoiceRegistry
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xAe2A6b70dcd391248677a1e3551Bc4a71260E685)
 */
export const invoiceRegistryAbi = [
  {
    type: 'constructor',
    inputs: [
      {
        name: 'engine',
        internalType: 'contract IPolicyEngine',
        type: 'address',
      },
      { name: 'escrow', internalType: 'address', type: 'address' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ENGINE',
    outputs: [
      { name: '', internalType: 'contract IPolicyEngine', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ESCROW',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'applyPayment',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'invoiceId', internalType: 'uint256', type: 'uint256' }],
    name: 'cancelInvoice',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'init',
        internalType: 'struct IInvoiceRegistry.InvoiceInit',
        type: 'tuple',
        components: [
          { name: 'payer', internalType: 'address', type: 'address' },
          { name: 'payerChain', internalType: 'uint64', type: 'uint64' },
          { name: 'dueDate', internalType: 'uint64', type: 'uint64' },
          { name: 'needsVerdict', internalType: 'bool', type: 'bool' },
          { name: 'token', internalType: 'address', type: 'address' },
          { name: 'amount', internalType: 'uint256', type: 'uint256' },
          { name: 'docHash', internalType: 'bytes32', type: 'bytes32' },
        ],
      },
    ],
    name: 'createInvoice',
    outputs: [{ name: 'invoiceId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'invoiceId', internalType: 'uint256', type: 'uint256' }],
    name: 'getInvoice',
    outputs: [
      {
        name: 'invoice',
        internalType: 'struct IInvoiceRegistry.Invoice',
        type: 'tuple',
        components: [
          { name: 'issuer', internalType: 'address', type: 'address' },
          { name: 'payer', internalType: 'address', type: 'address' },
          { name: 'payerChain', internalType: 'uint64', type: 'uint64' },
          { name: 'dueDate', internalType: 'uint64', type: 'uint64' },
          { name: 'needsVerdict', internalType: 'bool', type: 'bool' },
          {
            name: 'status',
            internalType: 'enum IInvoiceRegistry.InvoiceStatus',
            type: 'uint8',
          },
          { name: 'token', internalType: 'address', type: 'address' },
          { name: 'amount', internalType: 'uint256', type: 'uint256' },
          { name: 'paid', internalType: 'uint256', type: 'uint256' },
          { name: 'docHash', internalType: 'bytes32', type: 'bytes32' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'invoiceCount',
    outputs: [{ name: 'count', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'reversePayment',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
    ],
    name: 'InvoiceCancelled',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'issuer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'docHash',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
    ],
    name: 'InvoiceCreated',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'PaymentApplied',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'PaymentReversed',
  },
  { type: 'error', inputs: [], name: 'InvalidInvoice' },
  {
    type: 'error',
    inputs: [{ name: 'invoiceId', internalType: 'uint256', type: 'uint256' }],
    name: 'InvoiceNotCancellable',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotEscrow',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotIssuer',
  },
  {
    type: 'error',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'NotMember',
  },
  {
    type: 'error',
    inputs: [{ name: 'invoiceId', internalType: 'uint256', type: 'uint256' }],
    name: 'OverApplied',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xAe2A6b70dcd391248677a1e3551Bc4a71260E685)
 */
export const invoiceRegistryAddress = {
  31337: '0x95401dc811bb5740090279Ba06cfA8fcF6113778',
  11155111: '0xAe2A6b70dcd391248677a1e3551Bc4a71260E685',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xAe2A6b70dcd391248677a1e3551Bc4a71260E685)
 */
export const invoiceRegistryConfig = {
  address: invoiceRegistryAddress,
  abi: invoiceRegistryAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// PaymentModule
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xF7B17cC072f0163a89473C0a72fC4fe3d2D22ece)
 */
export const paymentModuleAbi = [
  {
    type: 'constructor',
    inputs: [
      { name: 'safe', internalType: 'address', type: 'address' },
      {
        name: 'engine',
        internalType: 'contract IPolicyEngine',
        type: 'address',
      },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'APPROVAL_TYPEHASH',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ENGINE',
    outputs: [
      { name: '', internalType: 'contract IPolicyEngine', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_PROPOSAL_TTL',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'PROPOSAL_TYPEHASH',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'SAFE',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'approval',
        internalType: 'struct IPaymentModule.Approval',
        type: 'tuple',
        components: [
          { name: 'proposalId', internalType: 'bytes32', type: 'bytes32' },
          { name: 'intentHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'approver', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    name: 'approvalDigest',
    outputs: [{ name: 'digest', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'id', internalType: 'bytes32', type: 'bytes32' }],
    name: 'cancel',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'eip712Domain',
    outputs: [
      { name: 'fields', internalType: 'bytes1', type: 'bytes1' },
      { name: 'name', internalType: 'string', type: 'string' },
      { name: 'version', internalType: 'string', type: 'string' },
      { name: 'chainId', internalType: 'uint256', type: 'uint256' },
      { name: 'verifyingContract', internalType: 'address', type: 'address' },
      { name: 'salt', internalType: 'bytes32', type: 'bytes32' },
      { name: 'extensions', internalType: 'uint256[]', type: 'uint256[]' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'id', internalType: 'bytes32', type: 'bytes32' },
      {
        name: 'calls',
        internalType: 'struct Call[]',
        type: 'tuple[]',
        components: [
          { name: 'target', internalType: 'address', type: 'address' },
          { name: 'value', internalType: 'uint256', type: 'uint256' },
          { name: 'data', internalType: 'bytes', type: 'bytes' },
          { name: 'operation', internalType: 'uint8', type: 'uint8' },
        ],
      },
      {
        name: 'approvals',
        internalType: 'struct IPaymentModule.SignedApproval[]',
        type: 'tuple[]',
        components: [
          {
            name: 'approval',
            internalType: 'struct IPaymentModule.Approval',
            type: 'tuple',
            components: [
              { name: 'proposalId', internalType: 'bytes32', type: 'bytes32' },
              { name: 'intentHash', internalType: 'bytes32', type: 'bytes32' },
              { name: 'approver', internalType: 'address', type: 'address' },
              { name: 'nonce', internalType: 'uint256', type: 'uint256' },
              { name: 'deadline', internalType: 'uint64', type: 'uint64' },
            ],
          },
          { name: 'signature', internalType: 'bytes', type: 'bytes' },
        ],
      },
    ],
    name: 'execute',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'executionContext',
    outputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'initiator', internalType: 'address', type: 'address' },
      { name: 'approvals', internalType: 'uint8', type: 'uint8' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'id', internalType: 'bytes32', type: 'bytes32' }],
    name: 'getProposal',
    outputs: [
      {
        name: 'record',
        internalType: 'struct IPaymentModule.ProposalRecord',
        type: 'tuple',
        components: [
          { name: 'intentHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'role', internalType: 'bytes32', type: 'bytes32' },
          { name: 'proposer', internalType: 'address', type: 'address' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
          {
            name: 'status',
            internalType: 'enum IPaymentModule.ProposalStatus',
            type: 'uint8',
          },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'calls',
        internalType: 'struct Call[]',
        type: 'tuple[]',
        components: [
          { name: 'target', internalType: 'address', type: 'address' },
          { name: 'value', internalType: 'uint256', type: 'uint256' },
          { name: 'data', internalType: 'bytes', type: 'bytes' },
          { name: 'operation', internalType: 'uint8', type: 'uint8' },
        ],
      },
    ],
    name: 'intentHash',
    outputs: [{ name: 'hash', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'nonce', internalType: 'uint256', type: 'uint256' }],
    name: 'invalidateNonce',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'signer', internalType: 'address', type: 'address' },
      { name: 'nonce', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'isNonceUsed',
    outputs: [{ name: 'used', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'proposal',
        internalType: 'struct IPaymentModule.Proposal',
        type: 'tuple',
        components: [
          { name: 'intentHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'role', internalType: 'bytes32', type: 'bytes32' },
          { name: 'proposer', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    name: 'proposalId',
    outputs: [{ name: 'id', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'calls',
        internalType: 'struct Call[]',
        type: 'tuple[]',
        components: [
          { name: 'target', internalType: 'address', type: 'address' },
          { name: 'value', internalType: 'uint256', type: 'uint256' },
          { name: 'data', internalType: 'bytes', type: 'bytes' },
          { name: 'operation', internalType: 'uint8', type: 'uint8' },
        ],
      },
      {
        name: 'proposal',
        internalType: 'struct IPaymentModule.Proposal',
        type: 'tuple',
        components: [
          { name: 'intentHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'role', internalType: 'bytes32', type: 'bytes32' },
          { name: 'proposer', internalType: 'address', type: 'address' },
          { name: 'nonce', internalType: 'uint256', type: 'uint256' },
          { name: 'deadline', internalType: 'uint64', type: 'uint64' },
        ],
      },
      { name: 'signature', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'propose',
    outputs: [{ name: 'id', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'nonpayable',
  },
  { type: 'event', anonymous: false, inputs: [], name: 'EIP712DomainChanged' },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'signer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'nonce',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'NonceInvalidated',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'proposalId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'ProposalCancelled',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'proposalId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'approvals',
        internalType: 'uint8',
        type: 'uint8',
        indexed: false,
      },
    ],
    name: 'ProposalExecuted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'proposalId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'proposer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'role',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
      {
        name: 'verdict',
        internalType: 'struct Verdict',
        type: 'tuple',
        components: [
          { name: 'decision', internalType: 'enum Decision', type: 'uint8' },
          { name: 'tier', internalType: 'uint8', type: 'uint8' },
          { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
          { name: 'usdValue', internalType: 'uint256', type: 'uint256' },
          { name: 'approvalsRequired', internalType: 'uint8', type: 'uint8' },
        ],
        indexed: false,
      },
    ],
    name: 'Proposed',
  },
  {
    type: 'error',
    inputs: [{ name: 'approver', internalType: 'address', type: 'address' }],
    name: 'AgentCannotApprove',
  },
  {
    type: 'error',
    inputs: [{ name: 'approver', internalType: 'address', type: 'address' }],
    name: 'ApprovalExpired',
  },
  {
    type: 'error',
    inputs: [{ name: 'approver', internalType: 'address', type: 'address' }],
    name: 'ApprovalMismatch',
  },
  {
    type: 'error',
    inputs: [{ name: 'approver', internalType: 'address', type: 'address' }],
    name: 'ApproversNotSorted',
  },
  {
    type: 'error',
    inputs: [{ name: 'index', internalType: 'uint256', type: 'uint256' }],
    name: 'CallFailed',
  },
  {
    type: 'error',
    inputs: [
      { name: 'expected', internalType: 'bytes32', type: 'bytes32' },
      { name: 'actual', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'IntentHashMismatch',
  },
  {
    type: 'error',
    inputs: [{ name: 'deadline', internalType: 'uint64', type: 'uint64' }],
    name: 'InvalidDeadline',
  },
  { type: 'error', inputs: [], name: 'InvalidShortString' },
  {
    type: 'error',
    inputs: [{ name: 'signer', internalType: 'address', type: 'address' }],
    name: 'InvalidSignature',
  },
  {
    type: 'error',
    inputs: [
      { name: 'signer', internalType: 'address', type: 'address' },
      { name: 'nonce', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'NonceAlreadyUsed',
  },
  {
    type: 'error',
    inputs: [
      { name: 'approvals', internalType: 'uint8', type: 'uint8' },
      { name: 'required', internalType: 'uint8', type: 'uint8' },
    ],
    name: 'NotEnoughApprovals',
  },
  {
    type: 'error',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'NotMember',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotProposerOrGuardian',
  },
  {
    type: 'error',
    inputs: [{ name: 'reason', internalType: 'bytes32', type: 'bytes32' }],
    name: 'ProposalDenied',
  },
  {
    type: 'error',
    inputs: [
      { name: 'proposalId', internalType: 'bytes32', type: 'bytes32' },
      { name: 'deadline', internalType: 'uint64', type: 'uint64' },
    ],
    name: 'ProposalExpired',
  },
  {
    type: 'error',
    inputs: [{ name: 'proposalId', internalType: 'bytes32', type: 'bytes32' }],
    name: 'ProposalNotOpen',
  },
  {
    type: 'error',
    inputs: [{ name: 'approver', internalType: 'address', type: 'address' }],
    name: 'ProposerCannotApprove',
  },
  { type: 'error', inputs: [], name: 'ReentrancyGuardReentrantCall' },
  {
    type: 'error',
    inputs: [{ name: 'str', internalType: 'string', type: 'string' }],
    name: 'StringTooLong',
  },
  {
    type: 'error',
    inputs: [{ name: 'role', internalType: 'bytes32', type: 'bytes32' }],
    name: 'UnsupportedRole',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xF7B17cC072f0163a89473C0a72fC4fe3d2D22ece)
 */
export const paymentModuleAddress = {
  31337: '0x9A676e781A523b5d0C0e43731313A708CB607508',
  11155111: '0xF7B17cC072f0163a89473C0a72fC4fe3d2D22ece',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0xF7B17cC072f0163a89473C0a72fC4fe3d2D22ece)
 */
export const paymentModuleConfig = {
  address: paymentModuleAddress,
  abi: paymentModuleAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// PolicyEngine
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x321Bf5a0a03aCA752AEe61B69Ad01cbA5eE95746)
 */
export const policyEngineAbi = [
  { type: 'constructor', inputs: [], stateMutability: 'nonpayable' },
  {
    type: 'function',
    inputs: [],
    name: 'DEFAULT_ADMIN_ROLE',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'GRACE_PERIOD',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'GUARD',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'GUARDIAN',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_CALLS',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_HOOKS',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_HOOK_GAS',
    outputs: [{ name: '', internalType: 'uint32', type: 'uint32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MIN_HOOK_GAS',
    outputs: [{ name: '', internalType: 'uint32', type: 'uint32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'OWNERS_APPROVALS',
    outputs: [{ name: '', internalType: 'uint8', type: 'uint8' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'PAUSE_ALL',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'POLICY_ADMIN',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'UPGRADE_INTERFACE_VERSION',
    outputs: [{ name: '', internalType: 'string', type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'bucketId', internalType: 'bytes32', type: 'bytes32' }],
    name: 'bucket',
    outputs: [
      {
        name: 'state',
        internalType: 'struct Bucket',
        type: 'tuple',
        components: [
          { name: 'capacityUsd', internalType: 'uint256', type: 'uint256' },
          {
            name: 'ratePerSecondUsd',
            internalType: 'uint256',
            type: 'uint256',
          },
          { name: 'availableUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'lastUpdate', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'changeId', internalType: 'uint256', type: 'uint256' }],
    name: 'cancelChange',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'chainConfig',
    outputs: [
      { name: 'ccipAdapter', internalType: 'address', type: 'address' },
      { name: 'localChainSelector', internalType: 'uint64', type: 'uint64' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'changeCount',
    outputs: [{ name: 'count', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'intent',
        internalType: 'struct Intent',
        type: 'tuple',
        components: [
          { name: 'safe', internalType: 'address', type: 'address' },
          { name: 'initiatorRole', internalType: 'bytes32', type: 'bytes32' },
          { name: 'initiator', internalType: 'address', type: 'address' },
          { name: 'chainId', internalType: 'uint64', type: 'uint64' },
          {
            name: 'calls',
            internalType: 'struct Call[]',
            type: 'tuple[]',
            components: [
              { name: 'target', internalType: 'address', type: 'address' },
              { name: 'value', internalType: 'uint256', type: 'uint256' },
              { name: 'data', internalType: 'bytes', type: 'bytes' },
              { name: 'operation', internalType: 'uint8', type: 'uint8' },
            ],
          },
        ],
      },
    ],
    name: 'consume',
    outputs: [
      {
        name: 'verdict',
        internalType: 'struct Verdict',
        type: 'tuple',
        components: [
          { name: 'decision', internalType: 'enum Decision', type: 'uint8' },
          { name: 'tier', internalType: 'uint8', type: 'uint8' },
          { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
          { name: 'usdValue', internalType: 'uint256', type: 'uint256' },
          { name: 'approvalsRequired', internalType: 'uint8', type: 'uint8' },
        ],
      },
      { name: 'reservationId', internalType: 'bytes32', type: 'bytes32' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'delays',
    outputs: [
      { name: 'changeDelay', internalType: 'uint64', type: 'uint64' },
      { name: 'payeeActivationDelay', internalType: 'uint64', type: 'uint64' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'intent',
        internalType: 'struct Intent',
        type: 'tuple',
        components: [
          { name: 'safe', internalType: 'address', type: 'address' },
          { name: 'initiatorRole', internalType: 'bytes32', type: 'bytes32' },
          { name: 'initiator', internalType: 'address', type: 'address' },
          { name: 'chainId', internalType: 'uint64', type: 'uint64' },
          {
            name: 'calls',
            internalType: 'struct Call[]',
            type: 'tuple[]',
            components: [
              { name: 'target', internalType: 'address', type: 'address' },
              { name: 'value', internalType: 'uint256', type: 'uint256' },
              { name: 'data', internalType: 'bytes', type: 'bytes' },
              { name: 'operation', internalType: 'uint8', type: 'uint8' },
            ],
          },
        ],
      },
    ],
    name: 'evaluate',
    outputs: [
      {
        name: 'verdict',
        internalType: 'struct Verdict',
        type: 'tuple',
        components: [
          { name: 'decision', internalType: 'enum Decision', type: 'uint8' },
          { name: 'tier', internalType: 'uint8', type: 'uint8' },
          { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
          { name: 'usdValue', internalType: 'uint256', type: 'uint256' },
          { name: 'approvalsRequired', internalType: 'uint8', type: 'uint8' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'changeId', internalType: 'uint256', type: 'uint256' }],
    name: 'executeChange',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'role', internalType: 'bytes32', type: 'bytes32' }],
    name: 'getRoleAdmin',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'grantRole',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'hardCapUsd',
    outputs: [{ name: 'capUsd', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'hasRole',
    outputs: [{ name: '', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'hooks',
    outputs: [
      {
        name: 'installed',
        internalType: 'struct IPolicyEngine.HookConfig[]',
        type: 'tuple[]',
        components: [
          { name: 'hook', internalType: 'address', type: 'address' },
          { name: 'gasLimit', internalType: 'uint32', type: 'uint32' },
          { name: 'flags', internalType: 'uint256', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'params',
        internalType: 'struct IPolicyEngine.InitParams',
        type: 'tuple',
        components: [
          { name: 'policyAdmin', internalType: 'address', type: 'address' },
          { name: 'guardian', internalType: 'address', type: 'address' },
          { name: 'guard', internalType: 'address', type: 'address' },
          { name: 'hardCapUsd', internalType: 'uint256', type: 'uint256' },
          {
            name: 'globalCapacityUsd',
            internalType: 'uint256',
            type: 'uint256',
          },
          {
            name: 'globalRatePerSecondUsd',
            internalType: 'uint256',
            type: 'uint256',
          },
          { name: 'changeDelay', internalType: 'uint64', type: 'uint64' },
          {
            name: 'payeeActivationDelay',
            internalType: 'uint64',
            type: 'uint64',
          },
          { name: 'ccipAdapter', internalType: 'address', type: 'address' },
          {
            name: 'localChainSelector',
            internalType: 'uint64',
            type: 'uint64',
          },
          {
            name: 'roles',
            internalType: 'struct IPolicyEngine.RoleInit[]',
            type: 'tuple[]',
            components: [
              { name: 'role', internalType: 'bytes32', type: 'bytes32' },
              {
                name: 'limits',
                internalType: 'struct IPolicyEngine.RoleLimits',
                type: 'tuple',
                components: [
                  {
                    name: 'autoLimitUsd',
                    internalType: 'uint256',
                    type: 'uint256',
                  },
                  {
                    name: 'tier2LimitUsd',
                    internalType: 'uint256',
                    type: 'uint256',
                  },
                  {
                    name: 'perTxCapUsd',
                    internalType: 'uint256',
                    type: 'uint256',
                  },
                  {
                    name: 'approvalsRequired',
                    internalType: 'uint8',
                    type: 'uint8',
                  },
                ],
              },
              {
                name: 'bucketCapacityUsd',
                internalType: 'uint256',
                type: 'uint256',
              },
              {
                name: 'bucketRatePerSecondUsd',
                internalType: 'uint256',
                type: 'uint256',
              },
            ],
          },
          {
            name: 'tokens',
            internalType: 'struct IPolicyEngine.TokenInit[]',
            type: 'tuple[]',
            components: [
              { name: 'token', internalType: 'address', type: 'address' },
              {
                name: 'config',
                internalType: 'struct IPolicyEngine.TokenConfig',
                type: 'tuple',
                components: [
                  { name: 'enabled', internalType: 'bool', type: 'bool' },
                  { name: 'feed', internalType: 'address', type: 'address' },
                  { name: 'maxAge', internalType: 'uint32', type: 'uint32' },
                  { name: 'isStable', internalType: 'bool', type: 'bool' },
                  {
                    name: 'tokenDecimals',
                    internalType: 'uint8',
                    type: 'uint8',
                  },
                  {
                    name: 'feedDecimals',
                    internalType: 'uint8',
                    type: 'uint8',
                  },
                  {
                    name: 'maxDeviationBps',
                    internalType: 'uint16',
                    type: 'uint16',
                  },
                  {
                    name: 'fixedPriceUsd18',
                    internalType: 'uint256',
                    type: 'uint256',
                  },
                  {
                    name: 'lastGoodPrice',
                    internalType: 'uint192',
                    type: 'uint192',
                  },
                  {
                    name: 'lastGoodPriceAt',
                    internalType: 'uint64',
                    type: 'uint64',
                  },
                ],
              },
            ],
          },
          {
            name: 'payees',
            internalType: 'struct IPolicyEngine.PayeeInit[]',
            type: 'tuple[]',
            components: [
              { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
              { name: 'payee', internalType: 'address', type: 'address' },
              { name: 'labelHash', internalType: 'bytes32', type: 'bytes32' },
            ],
          },
          {
            name: 'targets',
            internalType: 'struct IPolicyEngine.TargetInit[]',
            type: 'tuple[]',
            components: [
              { name: 'target', internalType: 'address', type: 'address' },
              { name: 'selector', internalType: 'bytes4', type: 'bytes4' },
            ],
          },
        ],
      },
    ],
    name: 'initialize',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'target', internalType: 'address', type: 'address' }],
    name: 'isDelegatecallAllowed',
    outputs: [{ name: 'allowed', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'scope', internalType: 'bytes32', type: 'bytes32' }],
    name: 'isPaused',
    outputs: [{ name: 'paused', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
    ],
    name: 'isPayeeActive',
    outputs: [{ name: 'active', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'callHash', internalType: 'bytes32', type: 'bytes32' }],
    name: 'isSafeCallApproved',
    outputs: [{ name: 'approved', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'target', internalType: 'address', type: 'address' },
      { name: 'selector', internalType: 'bytes4', type: 'bytes4' },
    ],
    name: 'isTargetAllowed',
    outputs: [{ name: 'allowed', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'kind', internalType: 'uint8', type: 'uint8' },
      { name: 'value', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'lowerLimit',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'scope', internalType: 'bytes32', type: 'bytes32' }],
    name: 'pause',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
    ],
    name: 'payeeInfo',
    outputs: [
      {
        name: 'info',
        internalType: 'struct IPolicyEngine.Payee',
        type: 'tuple',
        components: [
          { name: 'active', internalType: 'bool', type: 'bool' },
          { name: 'activatesAt', internalType: 'uint64', type: 'uint64' },
          { name: 'labelHash', internalType: 'bytes32', type: 'bytes32' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'changeId', internalType: 'uint256', type: 'uint256' }],
    name: 'pendingChange',
    outputs: [
      {
        name: 'change',
        internalType: 'struct IPolicyEngine.PendingChange',
        type: 'tuple',
        components: [
          {
            name: 'changeType',
            internalType: 'enum IPolicyEngine.ChangeType',
            type: 'uint8',
          },
          {
            name: 'status',
            internalType: 'enum IPolicyEngine.ChangeStatus',
            type: 'uint8',
          },
          { name: 'eta', internalType: 'uint64', type: 'uint64' },
          { name: 'payload', internalType: 'bytes', type: 'bytes' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'proxiableUUID',
    outputs: [{ name: '', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'changeType', internalType: 'uint8', type: 'uint8' },
      { name: 'payload', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'queueChange',
    outputs: [{ name: 'changeId', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'reservationId', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'refund',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
    ],
    name: 'removePayee',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'callerConfirmation', internalType: 'address', type: 'address' },
    ],
    name: 'renounceRole',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'reservationId', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'reservation',
    outputs: [
      {
        name: 'info',
        internalType: 'struct IPolicyEngine.Reservation',
        type: 'tuple',
        components: [
          { name: 'safe', internalType: 'address', type: 'address' },
          { name: 'role', internalType: 'bytes32', type: 'bytes32' },
          { name: 'usdValue', internalType: 'uint256', type: 'uint256' },
          { name: 'active', internalType: 'bool', type: 'bool' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'revokeRole',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'role', internalType: 'bytes32', type: 'bytes32' }],
    name: 'roleLimits',
    outputs: [
      {
        name: 'limits',
        internalType: 'struct IPolicyEngine.RoleLimits',
        type: 'tuple',
        components: [
          { name: 'autoLimitUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'tier2LimitUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'perTxCapUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'approvalsRequired', internalType: 'uint8', type: 'uint8' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'interfaceId', internalType: 'bytes4', type: 'bytes4' }],
    name: 'supportsInterface',
    outputs: [{ name: '', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'tokenConfig',
    outputs: [
      {
        name: 'config',
        internalType: 'struct IPolicyEngine.TokenConfig',
        type: 'tuple',
        components: [
          { name: 'enabled', internalType: 'bool', type: 'bool' },
          { name: 'feed', internalType: 'address', type: 'address' },
          { name: 'maxAge', internalType: 'uint32', type: 'uint32' },
          { name: 'isStable', internalType: 'bool', type: 'bool' },
          { name: 'tokenDecimals', internalType: 'uint8', type: 'uint8' },
          { name: 'feedDecimals', internalType: 'uint8', type: 'uint8' },
          { name: 'maxDeviationBps', internalType: 'uint16', type: 'uint16' },
          { name: 'fixedPriceUsd18', internalType: 'uint256', type: 'uint256' },
          { name: 'lastGoodPrice', internalType: 'uint192', type: 'uint192' },
          { name: 'lastGoodPriceAt', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'scope', internalType: 'bytes32', type: 'bytes32' }],
    name: 'unpause',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'newImplementation', internalType: 'address', type: 'address' },
      { name: 'data', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'upgradeToAndCall',
    outputs: [],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'usdValue',
    outputs: [
      { name: 'usd18', internalType: 'uint256', type: 'uint256' },
      { name: 'status', internalType: 'enum PriceStatus', type: 'uint8' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'callHash', internalType: 'bytes32', type: 'bytes32' }],
    name: 'useSafeCall',
    outputs: [{ name: 'used', internalType: 'bool', type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'bucketId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'capacityUsd',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'ratePerSecondUsd',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'BucketSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'changeId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
    ],
    name: 'ChangeCancelled',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'changeId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'changeType',
        internalType: 'enum IPolicyEngine.ChangeType',
        type: 'uint8',
        indexed: true,
      },
    ],
    name: 'ChangeExecuted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'changeId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'changeType',
        internalType: 'enum IPolicyEngine.ChangeType',
        type: 'uint8',
        indexed: true,
      },
      { name: 'eta', internalType: 'uint64', type: 'uint64', indexed: false },
      { name: 'payload', internalType: 'bytes', type: 'bytes', indexed: false },
    ],
    name: 'ChangeQueued',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'reservationId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      { name: 'safe', internalType: 'address', type: 'address', indexed: true },
      {
        name: 'usdValue',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'Consumed',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'hook', internalType: 'address', type: 'address', indexed: true },
      {
        name: 'gasLimit',
        internalType: 'uint32',
        type: 'uint32',
        indexed: false,
      },
    ],
    name: 'HookInstalled',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'hook', internalType: 'address', type: 'address', indexed: true },
    ],
    name: 'HookRemoved',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'version',
        internalType: 'uint64',
        type: 'uint64',
        indexed: false,
      },
    ],
    name: 'Initialized',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'price',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'updatedAt',
        internalType: 'uint64',
        type: 'uint64',
        indexed: false,
      },
    ],
    name: 'LastGoodPriceUpdated',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32', indexed: true },
      {
        name: 'kind',
        internalType: 'enum IPolicyEngine.LimitKind',
        type: 'uint8',
        indexed: true,
      },
      {
        name: 'value',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'LimitLowered',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'scope',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'Paused',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'payee',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'activatesAt',
        internalType: 'uint64',
        type: 'uint64',
        indexed: false,
      },
      {
        name: 'labelHash',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
    ],
    name: 'PayeeAdded',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'payee',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'PayeeRemoved',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'reservationId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'usdValue',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'Refunded',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32', indexed: true },
      {
        name: 'previousAdminRole',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'newAdminRole',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'RoleAdminChanged',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32', indexed: true },
      {
        name: 'account',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'sender',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'RoleGranted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32', indexed: true },
      {
        name: 'limits',
        internalType: 'struct IPolicyEngine.RoleLimits',
        type: 'tuple',
        components: [
          { name: 'autoLimitUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'tier2LimitUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'perTxCapUsd', internalType: 'uint256', type: 'uint256' },
          { name: 'approvalsRequired', internalType: 'uint8', type: 'uint8' },
        ],
        indexed: false,
      },
    ],
    name: 'RoleLimitsSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32', indexed: true },
      {
        name: 'account',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'sender',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'RoleRevoked',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'callHash',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'SafeCallApproved',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'callHash',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'SafeCallUsed',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'target',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'selector',
        internalType: 'bytes4',
        type: 'bytes4',
        indexed: true,
      },
      { name: 'allowed', internalType: 'bool', type: 'bool', indexed: false },
    ],
    name: 'TargetAllowed',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'config',
        internalType: 'struct IPolicyEngine.TokenConfig',
        type: 'tuple',
        components: [
          { name: 'enabled', internalType: 'bool', type: 'bool' },
          { name: 'feed', internalType: 'address', type: 'address' },
          { name: 'maxAge', internalType: 'uint32', type: 'uint32' },
          { name: 'isStable', internalType: 'bool', type: 'bool' },
          { name: 'tokenDecimals', internalType: 'uint8', type: 'uint8' },
          { name: 'feedDecimals', internalType: 'uint8', type: 'uint8' },
          { name: 'maxDeviationBps', internalType: 'uint16', type: 'uint16' },
          { name: 'fixedPriceUsd18', internalType: 'uint256', type: 'uint256' },
          { name: 'lastGoodPrice', internalType: 'uint192', type: 'uint192' },
          { name: 'lastGoodPriceAt', internalType: 'uint64', type: 'uint64' },
        ],
        indexed: false,
      },
    ],
    name: 'TokenConfigSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'TokenDisabled',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'scope',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
    ],
    name: 'Unpaused',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'implementation',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'Upgraded',
  },
  { type: 'error', inputs: [], name: 'AccessControlBadConfirmation' },
  {
    type: 'error',
    inputs: [
      { name: 'account', internalType: 'address', type: 'address' },
      { name: 'neededRole', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'AccessControlUnauthorizedAccount',
  },
  {
    type: 'error',
    inputs: [{ name: 'reason', internalType: 'bytes', type: 'bytes' }],
    name: 'AdapterCallFailed',
  },
  {
    type: 'error',
    inputs: [{ name: 'target', internalType: 'address', type: 'address' }],
    name: 'AddressEmptyCode',
  },
  { type: 'error', inputs: [], name: 'BucketDesync' },
  {
    type: 'error',
    inputs: [{ name: 'changeId', internalType: 'uint256', type: 'uint256' }],
    name: 'ChangeExpired',
  },
  {
    type: 'error',
    inputs: [{ name: 'changeId', internalType: 'uint256', type: 'uint256' }],
    name: 'ChangeNotQueued',
  },
  {
    type: 'error',
    inputs: [
      { name: 'changeId', internalType: 'uint256', type: 'uint256' },
      { name: 'eta', internalType: 'uint64', type: 'uint64' },
    ],
    name: 'ChangeNotReady',
  },
  {
    type: 'error',
    inputs: [{ name: 'role', internalType: 'bytes32', type: 'bytes32' }],
    name: 'DuplicateRole',
  },
  {
    type: 'error',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'DuplicateToken',
  },
  {
    type: 'error',
    inputs: [
      { name: 'implementation', internalType: 'address', type: 'address' },
    ],
    name: 'ERC1967InvalidImplementation',
  },
  { type: 'error', inputs: [], name: 'ERC1967NonPayable' },
  { type: 'error', inputs: [], name: 'FailedCall' },
  {
    type: 'error',
    inputs: [{ name: 'hook', internalType: 'address', type: 'address' }],
    name: 'HookAlreadyInstalled',
  },
  { type: 'error', inputs: [], name: 'InsufficientGasForHooks' },
  {
    type: 'error',
    inputs: [{ name: 'bucketId', internalType: 'bytes32', type: 'bytes32' }],
    name: 'InvalidBucket',
  },
  { type: 'error', inputs: [], name: 'InvalidChainConfig' },
  {
    type: 'error',
    inputs: [{ name: 'changeType', internalType: 'uint8', type: 'uint8' }],
    name: 'InvalidChange',
  },
  { type: 'error', inputs: [], name: 'InvalidGlobalConfig' },
  {
    type: 'error',
    inputs: [
      { name: 'hook', internalType: 'address', type: 'address' },
      { name: 'gasLimit', internalType: 'uint32', type: 'uint32' },
    ],
    name: 'InvalidHook',
  },
  { type: 'error', inputs: [], name: 'InvalidInitialization' },
  {
    type: 'error',
    inputs: [{ name: 'kind', internalType: 'uint8', type: 'uint8' }],
    name: 'InvalidLimitKind',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
    ],
    name: 'InvalidPayee',
  },
  {
    type: 'error',
    inputs: [{ name: 'role', internalType: 'bytes32', type: 'bytes32' }],
    name: 'InvalidRoleLimits',
  },
  {
    type: 'error',
    inputs: [
      { name: 'accessRole', internalType: 'bytes32', type: 'bytes32' },
      { name: 'account', internalType: 'address', type: 'address' },
    ],
    name: 'InvalidRoleMember',
  },
  {
    type: 'error',
    inputs: [
      { name: 'target', internalType: 'address', type: 'address' },
      { name: 'selector', internalType: 'bytes4', type: 'bytes4' },
    ],
    name: 'InvalidTarget',
  },
  {
    type: 'error',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'InvalidTokenConfig',
  },
  { type: 'error', inputs: [], name: 'NotInitializing' },
  {
    type: 'error',
    inputs: [
      { name: 'role', internalType: 'bytes32', type: 'bytes32' },
      {
        name: 'kind',
        internalType: 'enum IPolicyEngine.LimitKind',
        type: 'uint8',
      },
      { name: 'current', internalType: 'uint256', type: 'uint256' },
      { name: 'value', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'NotTightening',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'payee', internalType: 'address', type: 'address' },
    ],
    name: 'PayeeAlreadyListed',
  },
  { type: 'error', inputs: [], name: 'TooManyHooks' },
  { type: 'error', inputs: [], name: 'UUPSUnauthorizedCallContext' },
  {
    type: 'error',
    inputs: [{ name: 'slot', internalType: 'bytes32', type: 'bytes32' }],
    name: 'UUPSUnsupportedProxiableUUID',
  },
  {
    type: 'error',
    inputs: [
      { name: 'reservationId', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'UnknownReservation',
  },
  {
    type: 'error',
    inputs: [{ name: 'role', internalType: 'bytes32', type: 'bytes32' }],
    name: 'UnknownRole',
  },
  { type: 'error', inputs: [], name: 'UpgradeNotAllowed' },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x321Bf5a0a03aCA752AEe61B69Ad01cbA5eE95746)
 */
export const policyEngineAddress = {
  31337: '0x0DCd1Bf9A1b36cE34237eEaFef220932846BCD82',
  11155111: '0x321Bf5a0a03aCA752AEe61B69Ad01cbA5eE95746',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x321Bf5a0a03aCA752AEe61B69Ad01cbA5eE95746)
 */
export const policyEngineConfig = {
  address: policyEngineAddress,
  abi: policyEngineAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// PolicyGuard
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x2209BBD0bE8BeC5b27657c7a4641a3356ebACF68)
 */
export const policyGuardAbi = [
  {
    type: 'constructor',
    inputs: [
      {
        name: 'engine',
        internalType: 'contract IPolicyEngine',
        type: 'address',
      },
      { name: 'safe', internalType: 'address', type: 'address' },
      {
        name: 'paymentModule',
        internalType: 'contract IPaymentModule',
        type: 'address',
      },
      { name: 'guardian', internalType: 'address', type: 'address' },
      { name: 'removalDelay', internalType: 'uint64', type: 'uint64' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'ENGINE',
    outputs: [
      { name: '', internalType: 'contract IPolicyEngine', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'GUARDIAN',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'PAYMENT_MODULE',
    outputs: [
      { name: '', internalType: 'contract IPaymentModule', type: 'address' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'REMOVAL_DELAY',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'REMOVAL_WINDOW',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'SAFE',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'cancelRemoval',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: '', internalType: 'bytes32', type: 'bytes32' },
      { name: 'success', internalType: 'bool', type: 'bool' },
    ],
    name: 'checkAfterExecution',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'reservationId', internalType: 'bytes32', type: 'bytes32' },
      { name: 'success', internalType: 'bool', type: 'bool' },
    ],
    name: 'checkAfterModuleExecution',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'to', internalType: 'address', type: 'address' },
      { name: 'value', internalType: 'uint256', type: 'uint256' },
      { name: 'data', internalType: 'bytes', type: 'bytes' },
      { name: 'operation', internalType: 'enum Enum.Operation', type: 'uint8' },
      { name: 'module', internalType: 'address', type: 'address' },
    ],
    name: 'checkModuleTransaction',
    outputs: [
      { name: 'reservationId', internalType: 'bytes32', type: 'bytes32' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'to', internalType: 'address', type: 'address' },
      { name: 'value', internalType: 'uint256', type: 'uint256' },
      { name: 'data', internalType: 'bytes', type: 'bytes' },
      { name: 'operation', internalType: 'enum Enum.Operation', type: 'uint8' },
      { name: '', internalType: 'uint256', type: 'uint256' },
      { name: '', internalType: 'uint256', type: 'uint256' },
      { name: 'gasPrice', internalType: 'uint256', type: 'uint256' },
      { name: '', internalType: 'address', type: 'address' },
      { name: '', internalType: 'address payable', type: 'address' },
      { name: '', internalType: 'bytes', type: 'bytes' },
      { name: 'msgSender', internalType: 'address', type: 'address' },
    ],
    name: 'checkTransaction',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'isRemovalReady',
    outputs: [{ name: 'ready', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'removalEta',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'requestRemoval',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'to', internalType: 'address', type: 'address' },
      { name: 'value', internalType: 'uint256', type: 'uint256' },
      { name: 'data', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'safeCallHash',
    outputs: [{ name: 'callHash', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    inputs: [{ name: 'interfaceId', internalType: 'bytes4', type: 'bytes4' }],
    name: 'supportsInterface',
    outputs: [{ name: 'supported', internalType: 'bool', type: 'bool' }],
    stateMutability: 'pure',
  },
  { type: 'event', anonymous: false, inputs: [], name: 'RemovalCancelled' },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'eta', internalType: 'uint64', type: 'uint64', indexed: false },
    ],
    name: 'RemovalRequested',
  },
  {
    type: 'error',
    inputs: [{ name: 'gasPrice', internalType: 'uint256', type: 'uint256' }],
    name: 'GasRefundNotAllowed',
  },
  {
    type: 'error',
    inputs: [{ name: 'module', internalType: 'address', type: 'address' }],
    name: 'ModuleNotAllowed',
  },
  { type: 'error', inputs: [], name: 'NoExecutionContext' },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotSafe',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotSafeOrGuardian',
  },
  {
    type: 'error',
    inputs: [
      { name: 'decision', internalType: 'enum Decision', type: 'uint8' },
      { name: 'tier', internalType: 'uint8', type: 'uint8' },
      { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'PolicyRejected',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x2209BBD0bE8BeC5b27657c7a4641a3356ebACF68)
 */
export const policyGuardAddress = {
  31337: '0x0B306BF915C4d645ff596e518fAf3F9669b97016',
  11155111: '0x2209BBD0bE8BeC5b27657c7a4641a3356ebACF68',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x2209BBD0bE8BeC5b27657c7a4641a3356ebACF68)
 */
export const policyGuardConfig = {
  address: policyGuardAddress,
  abi: policyGuardAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// SpokeGateway
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x286a7329b3bC03C4c16F0fbc3144F698b59E0DCa)
 */
export const spokeGatewayAbi = [
  {
    type: 'constructor',
    inputs: [
      { name: 'router', internalType: 'address', type: 'address' },
      { name: 'hubChain', internalType: 'uint64', type: 'uint64' },
      { name: 'initialOwner', internalType: 'address', type: 'address' },
      { name: 'initialGuardian', internalType: 'address', type: 'address' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'HUB_CHAIN',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'acceptOwnership',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      {
        name: 'message',
        internalType: 'struct Client.Any2EVMMessage',
        type: 'tuple',
        components: [
          { name: 'messageId', internalType: 'bytes32', type: 'bytes32' },
          {
            name: 'sourceChainSelector',
            internalType: 'uint64',
            type: 'uint64',
          },
          { name: 'sender', internalType: 'bytes', type: 'bytes' },
          { name: 'data', internalType: 'bytes', type: 'bytes' },
          {
            name: 'destTokenAmounts',
            internalType: 'struct Client.EVMTokenAmount[]',
            type: 'tuple[]',
            components: [
              { name: 'token', internalType: 'address', type: 'address' },
              { name: 'amount', internalType: 'uint256', type: 'uint256' },
            ],
          },
        ],
      },
    ],
    name: 'ccipReceive',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'counterpart',
    outputs: [
      {
        name: 'lane',
        internalType: 'struct ICcipEndpoint.Counterpart',
        type: 'tuple',
        components: [
          { name: 'receiver', internalType: 'address', type: 'address' },
          { name: 'gasLimit', internalType: 'uint32', type: 'uint32' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'getRouter',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'guardian',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'heldId', internalType: 'uint256', type: 'uint256' }],
    name: 'heldDelivery',
    outputs: [
      {
        name: 'delivery',
        internalType: 'struct ISpokeGateway.HeldDelivery',
        type: 'tuple',
        components: [
          { name: 'recipient', internalType: 'address', type: 'address' },
          { name: 'token', internalType: 'address', type: 'address' },
          { name: 'amount', internalType: 'uint256', type: 'uint256' },
          { name: 'sourceChain', internalType: 'uint64', type: 'uint64' },
          { name: 'ref', internalType: 'bytes32', type: 'bytes32' },
          { name: 'reason', internalType: 'bytes32', type: 'bytes32' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'heldDeliveryCount',
    outputs: [{ name: 'count', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'isLanePaused',
    outputs: [{ name: 'paused', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'laneAvailable',
    outputs: [{ name: 'available', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'laneCap',
    outputs: [
      {
        name: 'state',
        internalType: 'struct LaneBucket',
        type: 'tuple',
        components: [
          { name: 'capacity', internalType: 'uint256', type: 'uint256' },
          { name: 'ratePerSecond', internalType: 'uint256', type: 'uint256' },
          { name: 'available', internalType: 'uint256', type: 'uint256' },
          { name: 'lastUpdate', internalType: 'uint64', type: 'uint64' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'capacity', internalType: 'uint256', type: 'uint256' },
      { name: 'ratePerSecond', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'lowerLaneCap',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'owner',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'pauseLane',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'payInvoice',
    outputs: [{ name: 'messageId', internalType: 'bytes32', type: 'bytes32' }],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'pendingOwner',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'invoiceId', internalType: 'uint256', type: 'uint256' },
      { name: 'payer', internalType: 'address', type: 'address' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'amount', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'quotePayInvoice',
    outputs: [{ name: 'fee', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'renounceOwnership',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'heldId', internalType: 'uint256', type: 'uint256' },
      { name: 'to', internalType: 'address', type: 'address' },
    ],
    name: 'rescueHeld',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'heldId', internalType: 'uint256', type: 'uint256' }],
    name: 'retryDelivery',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'receiver', internalType: 'address', type: 'address' },
      { name: 'gasLimit', internalType: 'uint32', type: 'uint32' },
    ],
    name: 'setCounterpart',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'newGuardian', internalType: 'address', type: 'address' }],
    name: 'setGuardian',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
      { name: 'capacity', internalType: 'uint256', type: 'uint256' },
      { name: 'ratePerSecond', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'setLaneCap',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'interfaceId', internalType: 'bytes4', type: 'bytes4' }],
    name: 'supportsInterface',
    outputs: [{ name: '', internalType: 'bool', type: 'bool' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    inputs: [{ name: 'newOwner', internalType: 'address', type: 'address' }],
    name: 'transferOwnership',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'unpauseLane',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'receiver',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'gasLimit',
        internalType: 'uint32',
        type: 'uint32',
        indexed: false,
      },
    ],
    name: 'CounterpartSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      { name: 'ref', internalType: 'bytes32', type: 'bytes32', indexed: true },
      {
        name: 'recipient',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'Delivered',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'heldId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'reason',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
    ],
    name: 'DeliveryHeld',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'guardian',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'GuardianSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'heldId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      { name: 'to', internalType: 'address', type: 'address', indexed: true },
    ],
    name: 'HeldDeliveryReleased',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'messageId',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      {
        name: 'invoiceId',
        internalType: 'uint256',
        type: 'uint256',
        indexed: true,
      },
      {
        name: 'payer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: false,
      },
      {
        name: 'amount',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      { name: 'fee', internalType: 'uint256', type: 'uint256', indexed: false },
    ],
    name: 'InvoicePaymentSent',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'token',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'capacity',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'ratePerSecond',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
    ],
    name: 'LaneCapSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
    ],
    name: 'LanePaused',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'chainSelector',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
    ],
    name: 'LaneUnpaused',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'previousOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'newOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'OwnershipTransferStarted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'previousOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'newOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'OwnershipTransferred',
  },
  { type: 'error', inputs: [], name: 'FeeRefundFailed' },
  {
    type: 'error',
    inputs: [{ name: 'heldId', internalType: 'uint256', type: 'uint256' }],
    name: 'HasRecipient',
  },
  {
    type: 'error',
    inputs: [
      { name: 'sent', internalType: 'uint256', type: 'uint256' },
      { name: 'required', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'InsufficientFee',
  },
  {
    type: 'error',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'InvalidCounterpart',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'InvalidLaneCap',
  },
  { type: 'error', inputs: [], name: 'InvalidPayment' },
  {
    type: 'error',
    inputs: [{ name: 'router', internalType: 'address', type: 'address' }],
    name: 'InvalidRouter',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'LaneCapUsedUp',
  },
  {
    type: 'error',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'LaneIsPaused',
  },
  {
    type: 'error',
    inputs: [{ name: 'heldId', internalType: 'uint256', type: 'uint256' }],
    name: 'NoRecipient',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotLaneAdmin',
  },
  {
    type: 'error',
    inputs: [{ name: 'caller', internalType: 'address', type: 'address' }],
    name: 'NotLaneGuardian',
  },
  {
    type: 'error',
    inputs: [
      { name: 'chainSelector', internalType: 'uint64', type: 'uint64' },
      { name: 'token', internalType: 'address', type: 'address' },
    ],
    name: 'NotTightening',
  },
  {
    type: 'error',
    inputs: [{ name: 'owner', internalType: 'address', type: 'address' }],
    name: 'OwnableInvalidOwner',
  },
  {
    type: 'error',
    inputs: [{ name: 'account', internalType: 'address', type: 'address' }],
    name: 'OwnableUnauthorizedAccount',
  },
  { type: 'error', inputs: [], name: 'ReentrancyGuardReentrantCall' },
  {
    type: 'error',
    inputs: [{ name: 'token', internalType: 'address', type: 'address' }],
    name: 'SafeERC20FailedOperation',
  },
  {
    type: 'error',
    inputs: [{ name: 'heldId', internalType: 'uint256', type: 'uint256' }],
    name: 'UnknownHeldDelivery',
  },
  {
    type: 'error',
    inputs: [{ name: 'chainSelector', internalType: 'uint64', type: 'uint64' }],
    name: 'UnknownLane',
  },
  {
    type: 'error',
    inputs: [
      { name: 'sourceChain', internalType: 'uint64', type: 'uint64' },
      { name: 'sender', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'UnknownSender',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
] as const

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x286a7329b3bC03C4c16F0fbc3144F698b59E0DCa)
 */
export const spokeGatewayAddress = {
  31337: '0x9d4454B023096f34B160D6B654540c56A1F81688',
  84532: '0x286a7329b3bC03C4c16F0fbc3144F698b59E0DCa',
} as const

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x286a7329b3bC03C4c16F0fbc3144F698b59E0DCa)
 */
export const spokeGatewayConfig = {
  address: spokeGatewayAddress,
  abi: spokeGatewayAbi,
} as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// Usdc
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x036CbD53842c5426634e7929541eC2318f3dCF7e)
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238)
 */
export const usdcAbi = [
  {
    type: 'event',
    inputs: [
      { name: 'owner', type: 'address', indexed: true },
      { name: 'spender', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    name: 'Approval',
  },
  {
    type: 'event',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    name: 'Transfer',
  },
  {
    type: 'function',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    name: 'allowance',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'decimals',
    outputs: [{ type: 'uint8' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'name',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'symbol',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'totalSupply',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transfer',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'sender', type: 'address' },
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transferFrom',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
] as const

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x036CbD53842c5426634e7929541eC2318f3dCF7e)
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238)
 */
export const usdcAddress = {
  31337: '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  84532: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  11155111: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
} as const

/**
 * -
 * - [__View Contract on Base Sepolia Basescan__](https://sepolia.basescan.org/address/0x036CbD53842c5426634e7929541eC2318f3dCF7e)
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238)
 */
export const usdcConfig = { address: usdcAddress, abi: usdcAbi } as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// Weth
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x097D90c9d3E0B50Ca60e1ae45F6A81010f9FB534)
 */
export const wethAbi = [
  {
    type: 'event',
    inputs: [
      { name: 'owner', type: 'address', indexed: true },
      { name: 'spender', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    name: 'Approval',
  },
  {
    type: 'event',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    name: 'Transfer',
  },
  {
    type: 'function',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    name: 'allowance',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'decimals',
    outputs: [{ type: 'uint8' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'name',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'symbol',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'totalSupply',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transfer',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'sender', type: 'address' },
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transferFrom',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
  },
] as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x097D90c9d3E0B50Ca60e1ae45F6A81010f9FB534)
 */
export const wethAddress = {
  31337: '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6',
  11155111: '0x097D90c9d3E0B50Ca60e1ae45F6A81010f9FB534',
} as const

/**
 * -
 * - [__View Contract on Sepolia Etherscan__](https://sepolia.etherscan.io/address/0x097D90c9d3E0B50Ca60e1ae45F6A81010f9FB534)
 */
export const wethConfig = { address: wethAddress, abi: wethAbi } as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// treasury
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

export const treasurySafeAddress = {
  11155111: '0xA8d23b1029D1a6d6780eF0A96C017C0617C0a3fF',
  31337: '0x2fF182FB05b07a779665712Cec6AD55c073B47B9',
} as const

export const deployBlock = { 11155111: 12288390n, 31337: 0n } as const
