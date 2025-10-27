#!/usr/bin/env npx tsx
/**
 * Automated Error Investigation Script
 *
 * Usage:
 *   npx tsx investigate-errors.ts --service api --time-range 1h
 *   npx tsx investigate-errors.ts --service checkout --time-range 30m --threshold 100
 */

import { KnowledgeBaseLoader } from '../../../../src/sme/loader.js';
import { SuggestQueryTool } from '../../../../src/sme/suggest-query.js';
import { ValidateQueryTool } from '../../../../src/sme/validate-query.js';
import { ExplainQueryTool } from '../../../../src/sme/explain-query.js';

interface InvestigationConfig {
  service: string;
  timeRange: string; // '1h', '30m', '24h'
  errorThreshold?: number;
  environment?: string;
}

interface InvestigationResult {
  summary: {
    totalErrors: number;
    timeRange: string;
    errorRate?: number;
    topErrors: Array<{ type: string; count: number }>;
  };
  rootCause: {
    identified: boolean;
    description?: string;
    confidence?: number;
  };
  recommendations: string[];
  queries: Array<{ purpose: string; query: string }>;
}

class ErrorInvestigator {
  private kb: any;
  private suggestTool: any;
  private validateTool: any;
  private explainTool: any;

  async initialize() {
    console.log('🔧 Initializing SME System...');
    const loader = new KnowledgeBaseLoader('./knowledge');
    this.kb = await loader.loadService('datadog');

    this.suggestTool = new SuggestQueryTool(this.kb);
    this.validateTool = new ValidateQueryTool(this.kb);
    this.explainTool = new ExplainQueryTool(this.kb);

    console.log('✅ SME System ready\n');
  }

  async investigate(config: InvestigationConfig): Promise<InvestigationResult> {
    console.log(`🔍 Investigating ${config.service} for errors in last ${config.timeRange}...\n`);

    // Step 1: Build error query using SME
    const errorQuery = await this.buildErrorQuery(config);

    // Step 2: Validate query
    const validation = await this.validateQuery(errorQuery);
    if (!validation.valid) {
      console.log(`⚠️  Query auto-corrected: ${validation.correctedQuery}\n`);
    }

    // Step 3: Execute query (simulated - would call DataDog API)
    const errorData = await this.executeQuery(validation.correctedQuery || errorQuery, config);

    // Step 4: Analyze error patterns
    const analysis = this.analyzeErrors(errorData);

    // Step 5: Identify root cause
    const rootCause = this.identifyRootCause(analysis);

    // Step 6: Generate recommendations
    const recommendations = this.generateRecommendations(analysis, rootCause);

    return {
      summary: {
        totalErrors: errorData.length,
        timeRange: config.timeRange,
        errorRate: this.calculateErrorRate(errorData),
        topErrors: analysis.topErrors
      },
      rootCause,
      recommendations,
      queries: [
        { purpose: 'Find errors', query: errorQuery },
        { purpose: 'Validated query', query: validation.correctedQuery || errorQuery }
      ]
    };
  }

  private async buildErrorQuery(config: InvestigationConfig): Promise<string> {
    console.log('📝 Building error query with SME...');

    const intent = config.environment
      ? `find all errors in ${config.service} service in ${config.environment} environment in last ${config.timeRange}`
      : `find all errors in ${config.service} service in last ${config.timeRange}`;

    const suggestion = await this.suggestTool.execute({
      service: 'datadog',
      intent,
      category: 'error_monitoring',
      maxSuggestions: 1
    });

    const query = suggestion.suggestions[0].query;
    console.log(`   Generated query: ${query}`);
    console.log(`   Confidence: ${(suggestion.suggestions[0].confidence * 100).toFixed(0)}%\n`);

    return query;
  }

  private async validateQuery(query: string) {
    console.log('✓ Validating query...');

    const result = await this.validateTool.execute({
      service: 'datadog',
      query,
      queryType: 'apm'
    });

    if (result.valid) {
      console.log('   ✅ Query is valid\n');
    } else {
      console.log(`   ❌ Query had errors: ${result.errors.length}`);
      result.errors.forEach(err => {
        console.log(`      - ${err.error}: ${err.suggestion}`);
      });
    }

    return result;
  }

  private async executeQuery(query: string, config: InvestigationConfig) {
    console.log('🔎 Executing query (simulated)...');

    // In real implementation, this would call DataDog API
    // For demo, return mock data
    const mockErrors = this.generateMockErrors(config);

    console.log(`   Found ${mockErrors.length} error traces\n`);
    return mockErrors;
  }

  private analyzeErrors(errors: any[]) {
    console.log('📊 Analyzing error patterns...');

    // Group by error type
    const errorTypes: Record<string, number> = {};
    errors.forEach(error => {
      errorTypes[error.type] = (errorTypes[error.type] || 0) + 1;
    });

    const topErrors = Object.entries(errorTypes)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    console.log('   Top error types:');
    topErrors.forEach((error, i) => {
      const percentage = (error.count / errors.length * 100).toFixed(1);
      console.log(`   ${i + 1}. ${error.type}: ${error.count} (${percentage}%)`);
    });
    console.log();

    return {
      totalErrors: errors.length,
      topErrors,
      errorTypes
    };
  }

  private identifyRootCause(analysis: any) {
    console.log('🎯 Identifying root cause...');

    // Simple heuristic: if one error type dominates (>60%), it's likely the root cause
    const dominantError = analysis.topErrors[0];
    const dominancePercentage = (dominantError.count / analysis.totalErrors * 100);

    if (dominancePercentage > 60) {
      console.log(`   ✅ Root cause identified: ${dominantError.type}`);
      console.log(`      Confidence: ${dominancePercentage.toFixed(0)}%\n`);

      return {
        identified: true,
        description: dominantError.type,
        confidence: dominancePercentage / 100
      };
    } else {
      console.log('   ⚠️  Multiple error types - requires deeper investigation\n');

      return {
        identified: false,
        description: 'Multiple error types present',
        confidence: 0
      };
    }
  }

  private generateRecommendations(analysis: any, rootCause: any): string[] {
    console.log('💡 Generating recommendations...');

    const recommendations: string[] = [];

    if (rootCause.identified) {
      // Specific recommendations based on error type
      if (rootCause.description.includes('Timeout')) {
        recommendations.push('Increase timeout values');
        recommendations.push('Check database query performance');
        recommendations.push('Review connection pool settings');
      } else if (rootCause.description.includes('NullPointer') || rootCause.description.includes('undefined')) {
        recommendations.push('Add null checks in recent code changes');
        recommendations.push('Review deployment diff for bug introduction');
        recommendations.push('Add defensive programming for edge cases');
      } else if (rootCause.description.includes('Connection')) {
        recommendations.push('Check network connectivity');
        recommendations.push('Verify service dependencies are healthy');
        recommendations.push('Review connection pool exhaustion');
      } else {
        recommendations.push('Review recent code changes');
        recommendations.push('Check for deployment correlation');
        recommendations.push('Add error logging for better diagnostics');
      }
    } else {
      recommendations.push('Investigate each error type separately');
      recommendations.push('Check for correlation with deployments or infrastructure changes');
      recommendations.push('Use correlation analysis across logs, traces, and metrics');
    }

    recommendations.push('Set up monitoring alerts for error rate threshold');
    recommendations.push('Document findings in incident report');

    recommendations.forEach((rec, i) => {
      console.log(`   ${i + 1}. ${rec}`);
    });
    console.log();

    return recommendations;
  }

  private calculateErrorRate(errors: any[]): number {
    // In real implementation, would calculate against total requests
    // For demo, return mock rate
    return 0.023; // 2.3%
  }

  private generateMockErrors(config: InvestigationConfig) {
    // Generate realistic mock error data
    const errorTypes = [
      'DatabaseTimeoutException',
      'NullPointerException',
      'ConnectionRefusedException',
      'ValidationError'
    ];

    const errors = [];
    const count = config.errorThreshold || 150;

    for (let i = 0; i < count; i++) {
      errors.push({
        type: errorTypes[Math.floor(Math.random() * errorTypes.length)],
        timestamp: new Date(Date.now() - Math.random() * 3600000),
        message: 'Error message...'
      });
    }

    // Make one error type dominant for demo
    for (let i = 0; i < count * 0.7; i++) {
      errors[i].type = 'DatabaseTimeoutException';
    }

    return errors;
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);

  // Parse arguments
  const config: InvestigationConfig = {
    service: args[args.indexOf('--service') + 1] || 'api',
    timeRange: args[args.indexOf('--time-range') + 1] || '1h',
    errorThreshold: parseInt(args[args.indexOf('--threshold') + 1]) || undefined,
    environment: args[args.indexOf('--env') + 1] || undefined
  };

  console.log('═'.repeat(80));
  console.log('🔍 Automated Error Investigation');
  console.log('═'.repeat(80));
  console.log();

  const investigator = new ErrorInvestigator();
  await investigator.initialize();

  const result = await investigator.investigate(config);

  console.log('═'.repeat(80));
  console.log('📋 Investigation Summary');
  console.log('═'.repeat(80));
  console.log(JSON.stringify(result, null, 2));
  console.log();

  if (result.rootCause.identified) {
    console.log('✅ Investigation complete - Root cause identified');
    process.exit(0);
  } else {
    console.log('⚠️  Investigation complete - Manual review required');
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('❌ Investigation failed:', error.message);
    process.exit(1);
  });
}

export { ErrorInvestigator, InvestigationConfig, InvestigationResult };
