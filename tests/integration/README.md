# Integration Tests

This directory contains integration tests that require external dependencies or resources.

## Semantic Search Tests (`engine/` folder)

The semantic search tests (`embedding-generator.test.ts`, `semantic-search.test.ts`, `hybrid-search.test.ts`) are located here because they:

1. **Require @xenova/transformers** - A large ESM-only library that Jest/ts-jest has difficulty processing
2. **Download ML models** - First run downloads ~23MB model (Xenova/all-MiniLM-L6-v2)
3. **Take longer to run** - Model initialization and inference takes more time than unit tests
4. **Are true integration tests** - Test actual ML model behavior, not just code logic

## Running Integration Tests

### Option 1: Direct Node.js Execution

Since these are integration tests using real ML models, you can run them directly:

```bash
# Build the project first
npm run build

# Run via Node.js (recommended for semantic search tests)
node --loader ts-node/esm tests/integration/engine/embedding-generator.test.ts
```

### Option 2: Manual Testing via MCP Server

Test the semantic search features by running the MCP server:

```bash
npm run build
npm run start
```

Then test using:
- **MCP Inspector**: `npx @modelcontextprotocol/inspector node dist/index.js`
- **Claude Desktop**: Configure as MCP server

### Option 3: Jest with Experimental ESM Support

Jest can run these tests with experimental ESM support (may be unstable):

```bash
# Update package.json temporarily:
# "type": "module"

NODE_OPTIONS="--experimental-vm-modules" npx jest tests/integration/

# Revert package.json after testing
```

## Test Coverage

Despite being in `integration/`, these tests provide comprehensive coverage:

**embedding-generator.test.ts** (27 tests):
- Model initialization and lazy loading
- Single and batch embedding generation
- Cosine similarity calculations
- Embedding serialization/deserialization
- Semantic relationship testing

**semantic-search.test.ts** (28 tests):
- Semantic similarity search
- Configuration management
- Pattern embedding generation
- Natural language queries
- Threshold filtering

**hybrid-search.test.ts** (31 tests):
- Hybrid fuzzy + semantic search
- Weight configuration (60% fuzzy, 40% semantic)
- Match type detection
- Real-world query scenarios

## Why Not Mock @xenova/transformers?

Mocking would defeat the purpose - these tests verify:
- Actual ML model behavior
- Real embedding generation
- Genuine semantic similarity
- Integration with Hugging Face transformers

The semantic search feature's value comes from real ML models, so integration testing is essential.

## Continuous Integration

For CI/CD pipelines:

1. **Option A**: Run integration tests in separate job with longer timeout
2. **Option B**: Skip semantic search tests, rely on manual MCP server testing
3. **Option C**: Use Docker container with pre-downloaded models

See [docs/TESTING_GUIDE.md](../../docs/TESTING_GUIDE.md) for detailed testing procedures.
