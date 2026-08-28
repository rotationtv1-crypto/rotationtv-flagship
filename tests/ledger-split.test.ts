/**
 * Unit tests for LedgerEngine split calculations
 * Tests the core financial logic without database dependencies
 */

// Inline the split logic for pure unit testing
interface SplitConfig {
  creatorRate: number;
  agencyRate: number;
  platformRate: number;
}

interface SplitResult {
  creatorAmount: number;
  agencyAmount: number;
  platformAmount: number;
  totalAmount: number;
}

function calculateSplit(totalAmount: number, config: SplitConfig): SplitResult {
  const creatorAmount = Math.floor(totalAmount * config.creatorRate);
  const agencyAmount = Math.floor(totalAmount * config.agencyRate);
  const platformAmount = totalAmount - creatorAmount - agencyAmount;
  return { creatorAmount, agencyAmount, platformAmount, totalAmount };
}

// === Tests ===
const DEFAULT_CONFIG: SplitConfig = { creatorRate: 0.60, agencyRate: 0.10, platformRate: 0.30 };

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`  ✓ ${message}`);
}

function runTests() {
  console.log('\n=== LedgerEngine Split Calculation Tests ===\n');

  // Test 1: Basic split
  console.log('Test: Default split (60/10/30)');
  const split1 = calculateSplit(1000, DEFAULT_CONFIG);
  assert(split1.creatorAmount === 600, `Creator gets 600 (got ${split1.creatorAmount})`);
  assert(split1.agencyAmount === 100, `Agency gets 100 (got ${split1.agencyAmount})`);
  assert(split1.platformAmount === 300, `Platform gets 300 (got ${split1.platformAmount})`);
  assert(split1.creatorAmount + split1.agencyAmount + split1.platformAmount === 1000, 'Total adds up to 1000');

  // Test 2: Rounding (non-divisible amounts)
  console.log('\nTest: Rounding with 7 diamonds');
  const split2 = calculateSplit(7, DEFAULT_CONFIG);
  assert(split2.creatorAmount === 4, `Creator gets floor(7*0.6)=4 (got ${split2.creatorAmount})`);
  assert(split2.agencyAmount === 0, `Agency gets floor(7*0.1)=0 (got ${split2.agencyAmount})`);
  assert(split2.platformAmount === 3, `Platform gets remainder=3 (got ${split2.platformAmount})`);
  assert(split2.creatorAmount + split2.agencyAmount + split2.platformAmount === 7, 'No value lost in rounding');

  // Test 3: Large amounts
  console.log('\nTest: Large amount (50000 diamonds)');
  const split3 = calculateSplit(50000, DEFAULT_CONFIG);
  assert(split3.creatorAmount === 30000, `Creator: 30000 (got ${split3.creatorAmount})`);
  assert(split3.agencyAmount === 5000, `Agency: 5000 (got ${split3.agencyAmount})`);
  assert(split3.platformAmount === 15000, `Platform: 15000 (got ${split3.platformAmount})`);

  // Test 4: Premium creator config
  console.log('\nTest: Premium creator config (65/10/25)');
  const premiumConfig: SplitConfig = { creatorRate: 0.65, agencyRate: 0.10, platformRate: 0.25 };
  const split4 = calculateSplit(1000, premiumConfig);
  assert(split4.creatorAmount === 650, `Creator: 650 (got ${split4.creatorAmount})`);
  assert(split4.agencyAmount === 100, `Agency: 100 (got ${split4.agencyAmount})`);
  assert(split4.platformAmount === 250, `Platform: 250 (got ${split4.platformAmount})`);

  // Test 5: Zero agency (no agency)
  console.log('\nTest: No agency split (70/0/30)');
  const noAgencyConfig: SplitConfig = { creatorRate: 0.70, agencyRate: 0.00, platformRate: 0.30 };
  const split5 = calculateSplit(1000, noAgencyConfig);
  assert(split5.creatorAmount === 700, `Creator: 700 (got ${split5.creatorAmount})`);
  assert(split5.agencyAmount === 0, `Agency: 0 (got ${split5.agencyAmount})`);
  assert(split5.platformAmount === 300, `Platform: 300 (got ${split5.platformAmount})`);

  // Test 6: Single coin gift
  console.log('\nTest: Minimum gift (1 diamond)');
  const split6 = calculateSplit(1, DEFAULT_CONFIG);
  assert(split6.creatorAmount + split6.agencyAmount + split6.platformAmount === 1, 'Single diamond preserved');

  // Test 7: Fee preview accuracy
  console.log('\nTest: Fee preview for 100 coins');
  const coinAmount = 100;
  const diamondEquivalent = Math.floor(coinAmount * 0.6);
  const preview = calculateSplit(diamondEquivalent, DEFAULT_CONFIG);
  assert(diamondEquivalent === 60, `60 diamonds from 100 coins (got ${diamondEquivalent})`);
  assert(preview.creatorAmount === 36, `Creator from preview: 36 (got ${preview.creatorAmount})`);

  console.log('\n=== All tests passed! ===\n');
}

runTests();
