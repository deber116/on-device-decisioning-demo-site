/*
Smoke test: verify the server builds, starts, and responds to requests.
This is a minimal test to ensure the demo is ready for live presentations.
*/

const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 3006;
const STARTUP_TIMEOUT = 30000; // 30 seconds for server startup
const REQUEST_TIMEOUT = 5000;

function assertSourceGuard(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function runSourceGuards() {
  const deleteCart = fs.readFileSync(path.resolve(__dirname, '../src/actions/deleteCart.js'), 'utf8');
  const addToCart = fs.readFileSync(path.resolve(__dirname, '../src/actions/addToCart.js'), 'utf8');
  const addToWishlist = fs.readFileSync(path.resolve(__dirname, '../src/actions/addToWishlist.js'), 'utf8');
  const fetchCart = fs.readFileSync(path.resolve(__dirname, '../src/actions/fetchCart.js'), 'utf8');
  const fetchWishlist = fs.readFileSync(path.resolve(__dirname, '../src/actions/fetchWishlist.js'), 'utf8');

  assertSourceGuard(
    !deleteCart.includes('cart/.json'),
    'deleteCart must not delete the shared Firebase cart root'
  );
  assertSourceGuard(
    deleteCart.includes('CartReducer.data') && deleteCart.includes('cart/${key}.json'),
    'deleteCart must delete only cart keys from the scoped Redux cart'
  );
  assertSourceGuard(
    addToCart.includes('guestKey: getOrCreateGuestKey()'),
    'addToCart must include a guestKey on every write'
  );
  assertSourceGuard(
    addToWishlist.includes('guestKey: getOrCreateGuestKey()'),
    'addToWishlist must include a guestKey on every write'
  );
  assertSourceGuard(
    fetchCart.includes('orderBy: \'"guestKey"\'') && fetchCart.includes('equalTo: `"${guestKey}"`'),
    'fetchCart must query only the current guestKey'
  );
  assertSourceGuard(
    fetchWishlist.includes('orderBy: \'"guestKey"\'') && fetchWishlist.includes('equalTo: `"${guestKey}"`'),
    'fetchWishlist must query only the current guestKey'
  );

  console.log('✓ Cart guest scoping source guards passed');
}

function makeRequest(path = '/') {
  return new Promise((resolve, reject) => {
    const req = http.get(`http://localhost:${PORT}${path}`, { timeout: REQUEST_TIMEOUT }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({ 
          statusCode: res.statusCode, 
          headers: res.headers,
          body: body
        });
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

async function runTest() {
  console.log('Starting smoke test...');
  runSourceGuards();
  console.log(`Launching server on port ${PORT}...`);

  const server = spawn('node', ['./server-build/index.js'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: PORT.toString() }
  });

  let serverOutput = '';
  let serverStarted = false;

  server.stdout.on('data', (data) => {
    const text = data.toString();
    serverOutput += text;
    process.stdout.write(text);
    
    if (text.includes('Server is listening')) {
      serverStarted = true;
    }
  });

  server.stderr.on('data', (data) => {
    const text = data.toString();
    serverOutput += text;
    process.stderr.write(text);
  });

  let exitCode = 0;
  
  try {
    // Wait for server to start
    const startTime = Date.now();
    while (!serverStarted && Date.now() - startTime < STARTUP_TIMEOUT) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    if (!serverStarted) {
      throw new Error('Server did not start within timeout period');
    }

    console.log('Server started successfully. Testing homepage...');

    // Test homepage
    const response = await makeRequest('/');
    if (response.statusCode !== 200) {
      throw new Error(`Homepage returned HTTP ${response.statusCode}`);
    }
    console.log(`✓ Homepage returned HTTP ${response.statusCode}`);

    // Test products.json endpoint
    const productsResponse = await makeRequest('/products.json');
    if (productsResponse.statusCode !== 200) {
      throw new Error(`/products.json returned HTTP ${productsResponse.statusCode}`);
    }
    const contentType = productsResponse.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      throw new Error(`/products.json returned wrong content-type: ${contentType}`);
    }
    if (productsResponse.body.trim().startsWith('<')) {
      throw new Error('/products.json returned HTML instead of JSON');
    }
    try {
      JSON.parse(productsResponse.body);
    } catch (parseError) {
      throw new Error(`/products.json returned invalid JSON: ${parseError.message}`);
    }
    console.log('✓ /products.json returned valid JSON');

    console.log('✓ Smoke test passed!');

  } catch (error) {
    console.error('✗ Smoke test failed:', error.message);
    console.error('Server output:', serverOutput);
    exitCode = 1;
  } finally {
    server.kill();
    process.exit(exitCode);
  }
}

runTest();
