/*
Unit test: checkout cart cleanup must only delete the current visitor's cart
item keys. The Firebase cart backend is shared, so deleting /cart/.json would
erase every visitor's cart.
*/

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const babel = require('@babel/core');

const CART_ROOT_URL = 'https://e-commerce-react-redux-demo.firebaseio.com/cart/.json';
const CART_ITEM_URL = (key) => `https://e-commerce-react-redux-demo.firebaseio.com/cart/${key}.json`;

const repoRoot = path.resolve(__dirname, '..');
const sourceFile = path.join(repoRoot, 'src/actions/deleteCart.js');
const source = fs.readFileSync(sourceFile, 'utf8');
const transformed = babel.transformSync(source, {
  filename: sourceFile,
  presets: ['@babel/preset-env'],
  babelrc: false,
  configFile: false
}).code;

function loadDeleteCart(axiosMock) {
  const mod = new Module(sourceFile, module);
  mod.filename = sourceFile;
  mod.paths = Module._nodeModulePaths(path.dirname(sourceFile));

  const originalRequire = mod.require.bind(mod);
  mod.require = (request) => {
    if (request === 'axios') {
      return axiosMock;
    }
    if (request === '../store') {
      return {};
    }
    if (request === './fetchCart') {
      return { fetchCart: () => ({ type: 'FETCH_CART_CALLED' }) };
    }
    return originalRequire(request);
  };

  mod._compile(transformed, sourceFile);
  return mod.exports.deleteCart;
}

async function runTest() {
  const deletedUrls = [];
  const dispatchedTypes = [];
  const axiosMock = {
    delete: (url) => {
      deletedUrls.push(url);
      return Promise.resolve({ data: null });
    }
  };

  const deleteCart = loadDeleteCart(axiosMock);
  await deleteCart({
    itemA: { id: 1, guestKey: 'guest-1' },
    itemB: { id: 2, guestKey: 'guest-1' }
  })((action) => dispatchedTypes.push(action.type));

  assert.deepStrictEqual(deletedUrls, [CART_ITEM_URL('itemA'), CART_ITEM_URL('itemB')]);
  assert(!deletedUrls.includes(CART_ROOT_URL), 'deleteCart must not delete the shared cart root');
  assert.deepStrictEqual(dispatchedTypes, [
    'REQUEST_DELETE_CART',
    'RECEIVE_DELETE_CART',
    'FETCH_CART_CALLED'
  ]);

  const emptyDeletedUrls = [];
  const deleteEmptyCart = loadDeleteCart({
    delete: (url) => {
      emptyDeletedUrls.push(url);
      return Promise.resolve({ data: null });
    }
  });

  await deleteEmptyCart({})(() => {});
  assert.deepStrictEqual(emptyDeletedUrls, []);

  console.log('✓ deleteCart deletes only scoped cart item keys');
}

runTest().catch((error) => {
  console.error('✗ cart delete unit test failed:', error.message);
  process.exit(1);
});
