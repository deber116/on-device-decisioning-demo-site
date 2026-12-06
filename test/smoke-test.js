/*
Smoke test: verify the server builds, starts, and responds to requests.
This is a minimal test to ensure the demo is ready for live presentations.
*/

const http = require('http');
const { spawn } = require('child_process');

const PORT = 3006;
const STARTUP_TIMEOUT = 30000; // 30 seconds for server startup
const REQUEST_TIMEOUT = 5000;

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

function assertRootRelativeAssets(response, path) {
  if (!response.body.includes('href="/assets/css/base.min.css"')) {
    throw new Error(`${path} did not reference the base stylesheet from /assets`);
  }
  if (!response.body.includes('href="/assets/css/app.css"')) {
    throw new Error(`${path} did not reference the app stylesheet from /assets`);
  }
  if (!response.body.includes('src="/assets/js/app.js"')) {
    throw new Error(`${path} did not reference the client bundle from /assets`);
  }
}

async function runTest() {
  console.log('Starting smoke test...');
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
    assertRootRelativeAssets(response, '/');
    console.log(`✓ Homepage returned HTTP ${response.statusCode}`);

    // Nested routes must still load static assets from the root /assets mount.
    const cartResponse = await makeRequest('/cart');
    if (cartResponse.statusCode !== 200) {
      throw new Error(`/cart returned HTTP ${cartResponse.statusCode}`);
    }
    assertRootRelativeAssets(cartResponse, '/cart');
    console.log('✓ Nested routes use root-relative static assets');

    const bundleResponse = await makeRequest('/assets/js/app.js');
    if (bundleResponse.statusCode !== 200) {
      throw new Error(`/assets/js/app.js returned HTTP ${bundleResponse.statusCode}`);
    }
    const bundleContentType = bundleResponse.headers['content-type'];
    if (!bundleContentType || !bundleContentType.includes('application/javascript')) {
      throw new Error(`/assets/js/app.js returned wrong content-type: ${bundleContentType}`);
    }
    if (bundleResponse.body.trim().startsWith('<')) {
      throw new Error('/assets/js/app.js returned HTML instead of JavaScript');
    }
    console.log('✓ Client bundle returned JavaScript');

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
