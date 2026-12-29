import { createPublicClient, http, type PublicClient } from "viem";
import { baseSepolia, foundry } from "viem/chains";
import { ANVIL_RPC_URL, HUB_CHAIN, SPOKE_CHAIN_ID } from "@tpl/shared/contracts";
import { spokeGatewayAbi, spokeGatewayAddress } from "@tpl/shared/generated";

/**
 * Reads from Base Sepolia (W11c). A plain read client, not a second wallet network: nobody signs or sends on Base in this
 * app, so a wallet that sits on Base still counts as being on the wrong network.
 */
export const spokeClient: PublicClient =
  HUB_CHAIN === "anvil"
    ? createPublicClient({ chain: foundry, transport: http(ANVIL_RPC_URL) })
    : (createPublicClient({ chain: baseSepolia, transport: http(process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL || undefined) }) as PublicClient);

export const SPOKE = { address: spokeGatewayAddress[SPOKE_CHAIN_ID], abi: spokeGatewayAbi } as const;
