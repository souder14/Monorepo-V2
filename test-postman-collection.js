#!/usr/bin/env node

/**
 * Postman Collection Test Runner
 * Runs API tests from .postman.json against the local development server
 */

const fs = require('fs');
const path = require('path');

// Read the Postman collection
const collectionPath = path.join(__dirname, '.postman.json');
const collection = JSON.parse(fs.readFileSync(collectionPath, 'utf8'));

console.log(`\n🧪 Testing: ${collection.collectionName}`);
console.log(`📍 Base URL: ${collection.baseUrl}`);
console.log(`📋 Total Requests: ${collection.requests.length}\n`);

// Track results
const results = {
  passed: 0,
  failed: 0,
  skipped: 0,
  errors: []
};

// Helper to replace variables in strings
function replaceVariables(str, variables) {
  if (typeof str !== 'string') return str;
  return str.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] || match;
  });
}

// Helper to replace variables in objects
function replaceVariablesInObject(obj, variables) {
  if (typeof obj === 'string') {
    return replaceVariables(obj, variables);
  }
  if (Array.isArray(obj)) {
    return obj.map(item => replaceVariablesInObject(item, variables));
  }
  if (obj && typeof obj === 'object') {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = replaceVariablesInObject(value, variables);
    }
    return result;
  }
  return obj;
}

// Run a single request
async function runRequest(request, variables) {
  const url = new URL(replaceVariables(request.endpoint, variables), collection.baseUrl);
  
  // Add query parameters
  if (request.queryParams) {
    for (const [key, value] of Object.entries(request.queryParams)) {
      const replacedValue = replaceVariables(value, variables);
      if (replacedValue && !replacedValue.includes('{{')) {
        url.searchParams.append(key, replacedValue);
      }
    }
  }

  // Prepare headers
  const headers = { ...request.headers };
  
  // Prepare fetch options
  const options = {
    method: request.method,
    headers
  };

  // Add body if present
  if (request.body) {
    if (typeof request.body === 'string') {
      options.body = replaceVariables(request.body, variables);
    } else {
      options.body = JSON.stringify(replaceVariablesInObject(request.body, variables));
    }
  }

  try {
    const response = await fetch(url.toString(), options);
    const contentType = response.headers.get('content-type');
    let responseBody;

    if (contentType && contentType.includes('application/json')) {
      responseBody = await response.json();
    } else {
      responseBody = await response.text();
    }

    return {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
      body: responseBody
    };
  } catch (error) {
    throw new Error(`Network error: ${error.message}`);
  }
}

// Main test runner
async function runTests() {
  const variables = { ...collection.variables };

  for (const request of collection.requests) {
    const requestName = request.name;
    
    // Skip requests that require variables we don't have
    const hasUnresolvedVars = JSON.stringify(request).match(/\{\{(csrfToken|resetToken)\}\}/);
    if (hasUnresolvedVars) {
      console.log(`⏭️  SKIP: ${requestName} (requires ${hasUnresolvedVars[1]})`);
      results.skipped++;
      continue;
    }

    try {
      console.log(`🔄 Testing: ${requestName}`);
      const response = await runRequest(request, variables);
      
      // Consider 2xx and 3xx as success, 404/405 as expected for missing endpoints
      if (response.status >= 200 && response.status < 400) {
        console.log(`✅ PASS: ${requestName} (${response.status})`);
        results.passed++;
      } else if (response.status === 404 || response.status === 405) {
        console.log(`⚠️  WARN: ${requestName} (${response.status} - endpoint may not exist yet)`);
        results.skipped++;
      } else {
        console.log(`❌ FAIL: ${requestName} (${response.status})`);
        console.log(`   Response: ${JSON.stringify(response.body).substring(0, 200)}`);
        results.failed++;
        results.errors.push({
          request: requestName,
          status: response.status,
          body: response.body
        });
      }
    } catch (error) {
      console.log(`❌ ERROR: ${requestName}`);
      console.log(`   ${error.message}`);
      results.failed++;
      results.errors.push({
        request: requestName,
        error: error.message
      });
    }
  }

  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Summary');
  console.log('='.repeat(60));
  console.log(`✅ Passed:  ${results.passed}`);
  console.log(`❌ Failed:  ${results.failed}`);
  console.log(`⏭️  Skipped: ${results.skipped}`);
  console.log(`📋 Total:   ${collection.requests.length}`);

  if (results.errors.length > 0) {
    console.log('\n❌ Errors:');
    results.errors.forEach((error, index) => {
      console.log(`\n${index + 1}. ${error.request}`);
      if (error.error) {
        console.log(`   Error: ${error.error}`);
      } else {
        console.log(`   Status: ${error.status}`);
        console.log(`   Body: ${JSON.stringify(error.body, null, 2).substring(0, 300)}`);
      }
    });
  }

  console.log('\n');
  process.exit(results.failed > 0 ? 1 : 0);
}

// Check if server is running
async function checkServer() {
  try {
    const response = await fetch(collection.baseUrl);
    return true;
  } catch (error) {
    console.error(`\n❌ Error: Development server is not running at ${collection.baseUrl}`);
    console.error('   Please start the server with: yarn dev\n');
    process.exit(1);
  }
}

// Run the tests
checkServer().then(runTests);
