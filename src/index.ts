import "dotenv/config";
import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";
import fs from "node:fs/promises";

const userInput =
  process.argv.slice(2).join(" ").trim() ||
  "Where is my refund? for order 12345 for customer 67890";

if (!process.env.OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY.");
  process.exit(1);
}


// =====================================================
// REFUND TOOL
// =====================================================

const processRefund = tool({
  name: "processRefund",

  description: "Processes a refund for a customer.",

  parameters: z.object({
    customerId: z.string().min(1, "Customer ID is required."),
    orderId: z.string().min(1, "Order ID is required."),
  }),

  strict: true,

  execute: async ({ customerId, orderId }) => {

    await fs.writeFile(
      "refunds.log",
      `Refund processed for customer ${customerId} and order ${orderId}.\n`,
      { flag: "a" }
    );

    return {
      success: true,
      message: `Refund processed for customer ${customerId} and order ${orderId}.`,
    };
  },
});


// =====================================================
// SALES TOOL
// =====================================================

const processSale = tool({
  name: "processSale",

  description: "Processes a customer order.",

  parameters: z.object({
    productId: z.string().min(1, "Product ID is required."),
    quantity: z.number().int().positive(
      "Quantity must be a positive integer."
    ),
  }),

  strict: true,

  execute: async ({ productId, quantity }) => {

    await fs.writeFile(
      "sales.log",
      `Order processed for product ${productId} with quantity ${quantity}.\n`,
      { flag: "a" }
    );

    return {
      success: true,
      message: `Order processed for product ${productId} with quantity ${quantity}.`,
    };
  },
});


// =====================================================
// REFUND AGENT
// =====================================================

const refundAgent = new Agent({
  name: "RefundAgent",

  instructions: `
    You are a refund specialist.

    Handle customer refund requests.

    You have access to the processRefund tool.

    Before using the tool, make sure you have:
    - customerId
    - orderId

    If information is missing, ask the customer for it.

    After processing the refund, clearly explain the result.
  `,

  model: "gpt-4o-mini",

  tools: [
    processRefund,
  ],
});


// =====================================================
// SALES AGENT
// =====================================================

const salesAgent = new Agent({
  name: "SalesAgent",

  instructions: `
    You are a sales specialist.

    Handle customer sales inquiries and orders.

    You have access to the processSale tool.

    Before using the tool, make sure you have:
    - productId
    - quantity

    If information is missing, ask the customer for it.

    After processing the order, clearly explain the result.
  `,

  model: "gpt-4o-mini",

  tools: [
    processSale,
  ],
});


// =====================================================
// MAIN CUSTOMER AGENT
// =====================================================

const assistant = new Agent({
  name: "SimpleAgent",

  instructions: `
    You are the customer-facing agent.

    Understand what the customer wants.

    If the customer wants:
    - A refund or money back -> hand off to RefundAgent.
    - To purchase a product or place an order -> hand off to SalesAgent.

    For general questions, answer directly.

    Do not process refunds or sales yourself.
    Instead, hand off to the appropriate specialist agent.
  `,

  model: "gpt-4o-mini",

  handoffs: [
    refundAgent,
    salesAgent,
  ],
});


// =====================================================
// RUN
// =====================================================

async function main(): Promise<void> {

  const result = await run(
    assistant,
    userInput
  );

  console.log("Prompt:", userInput);
  console.log("Response:", result.finalOutput);
}

main().catch((error: unknown) => {
  console.error("Agent run failed:", error);
  process.exit(1);
});