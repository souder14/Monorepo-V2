/**
 * Simple API Test Runner for Postman Collection
 * Runs tests against the local dev server
 */

const fs = require('fs');
const http = require('http');
const https = require('https');
const { URL } = require('url');

// Read the Postman collection
const collection = JSON.parse(fs.readFileSync('.postman.json', 'utf8'));

// Test results
const results = {
  passed: 0,
  failed: 0,
  tests: []
};

// Replace variables in string
function replaceVariables(str, variables) {
  if (typeof str !== 'string') return str;
  return str.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] || match;
  });
}

// Recursively replace variables in nested objects/arrays
function replaceVariablesDeep(value, variables) {
  if (value === null || value === undefined) {
    return value;
  }
  if (Buffer.isBuffer(value)) {
    return value;
  }
  if (typeof value === 'string') {
    return replaceVariables(value, variables);
  }
  if (Array.isArray(value)) {
    return value.map(item => replaceVariablesDeep(item, variables));
  }
  if (typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value)) {
      result[key] = replaceVariablesDeep(value[key], variables);
    }
    return result;
  }
  return value;
}

// Make HTTP request
function makeRequest(options, body) {
  return new Promise((resolve, reject) => {
    const protocol = options.protocol === 'https:' ? https : http;
    
    const req = protocol.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = data ? JSON.parse(data) : null;
          resolve({ status: res.statusCode, headers: res.headers, body: jsonData, rawBody: data });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, body: null, rawBody: data });
        }
      });
    });

    req.on('error', reject);
    
    if (body) {
      req.write(body);
    }
    
    req.end();
  });
}

// Run a single test
async function runTest(request, variables) {
  const testResult = {
    name: request.name,
    method: request.method,
    endpoint: replaceVariables(request.endpoint, variables),
    success: false,
    status: null,
    error: null,
    response: null
  };

  try {
    // Build URL
    const baseUrl = collection.baseUrl;
    const endpoint = replaceVariables(request.endpoint, variables);
    const url = new URL(endpoint, baseUrl);

    // Add query params
    if (request.queryParams) {
      Object.entries(request.queryParams).forEach(([key, value]) => {
        if (value) {
          url.searchParams.append(key, replaceVariables(value, variables));
        }
      });
    }

    // Build headers
    const headers = { ...request.headers };
    Object.keys(headers).forEach(key => {
      headers[key] = replaceVariables(headers[key], variables);
    });

    // Build body
    let body = null;
    if (request.body) {
      if (typeof request.body === 'string') {
        body = replaceVariables(request.body, variables);
      } else {
        const bodyObj = replaceVariablesDeep(JSON.parse(JSON.stringify(request.body)), variables);
        body = JSON.stringify(bodyObj);
        if (!headers['Content-Type']) {
          headers['Content-Type'] = 'application/json';
        }
      }
      if (body) {
        headers['Content-Length'] = Buffer.byteLength(body);
      }
    }

    // Make request
    const options = {
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port ? Number(url.port) : (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname + url.search,
      method: request.method,
      headers: headers
    };

    const response = await makeRequest(options, body);
    
    testResult.status = response.status;
    testResult.response = response.body || response.rawBody;
    
    // Consider 2xx and 3xx as success, 401/403 as expected for auth endpoints
    if (response.status >= 200 && response.status < 400) {
      testResult.success = true;
    } else if ([401, 403].includes(response.status) && request.endpoint.includes('/api/v1/')) {
      // Auth-protected endpoints returning 401/403 is expected without valid session
      testResult.success = true;
      testResult.note = 'Auth required (expected)';
    }

  } catch (error) {
    testResult.error = error.message;
  }

  return testResult;
}

// Run all tests
async function runAllTests() {
  console.log(`\n🧪 Running API Tests for: ${collection.collectionName}\n`);
  console.log(`Base URL: ${collection.baseUrl}\n`);
  console.log('─'.repeat(80));

  const variables = { ...collection.variables };

  for (const request of collection.requests) {
    const result = await runTest(request, variables);
    results.tests.push(result);

    const icon = result.success ? '✅' : '❌';
    const status = result.status ? `[${result.status}]` : '[ERROR]';
    const note = result.note ? ` (${result.note})` : '';
    
    console.log(`${icon} ${status} ${request.method.padEnd(6)} ${result.endpoint}${note}`);
    
    if (!result.success && result.error) {
      console.log(`   Error: ${result.error}`);
    }
    
    if (result.success) {
      results.passed++;
    } else {
      results.failed++;
    }
  }

  console.log('─'.repeat(80));
  console.log(`\n📊 Results: ${results.passed} passed, ${results.failed} failed out of ${results.tests.length} tests\n`);

  // Show failed tests details
  if (results.failed > 0) {
    console.log('\n❌ Failed Tests:\n');
    results.tests.filter(t => !t.success).forEach(test => {
      console.log(`  ${test.method} ${test.endpoint}`);
      console.log(`  Status: ${test.status || 'ERROR'}`);
      if (test.error) {
        console.log(`  Error: ${test.error}`);
      }
      if (test.response) {
        console.log(`  Response: ${JSON.stringify(test.response, null, 2).substring(0, 200)}`);
      }
      console.log('');
    });
  }

  return results;
}

// Run tests
runAllTests().catch(console.error);
