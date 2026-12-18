// Phase 1 stock updates live in a small pure function so we can test the rules.
export function addReceivedStock(currentStock, quantity) {
  if (!Number.isSafeInteger(currentStock) || currentStock < 0) {
    throw new Error('Current stock must be a non-negative whole number.');
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new Error('Received quantity must be a positive whole number.');
  }

  const updatedStock = currentStock + quantity;
  if (!Number.isSafeInteger(updatedStock)) {
    throw new Error('Stock total is too large.');
  }
  return updatedStock;
}
