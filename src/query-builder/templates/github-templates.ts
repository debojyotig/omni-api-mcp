/**
 * GitHub Query Templates
 *
 * Pre-defined query templates for common GitHub API patterns.
 */

import type { RestQuery, ParsedIntent } from '../../types/query-builder.js';

/**
 * Parameters for GitHub queries
 */
export interface GitHubQueryParams {
  owner?: string;
  repo?: string;
  state?: 'open' | 'closed' | 'all';
  timeRange?: {
    start: string;
    end: string;
  };
  limit?: number;
  [key: string]: any;
}

/**
 * GitHub query template library
 */
export const GitHubTemplates = {
  /**
   * Repository Templates
   */
  repositories: {
    /**
     * List repositories for an owner
     */
    listRepos: (params: GitHubQueryParams): RestQuery => ({
      method: 'GET',
      path: params.owner ? `/users/${params.owner}/repos` : '/user/repos',
      queryParams: {
        type: 'all',
        sort: 'updated',
        direction: 'desc',
        per_page: params.limit || 30
      }
    }),

    /**
     * Get repository details
     */
    getRepo: (params: GitHubQueryParams): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}`,
        queryParams: {}
      };
    }
  },

  /**
   * Issue Templates
   */
  issues: {
    /**
     * List issues
     */
    listIssues: (params: GitHubQueryParams): RestQuery => {
      const path = params.owner && params.repo
        ? `/repos/${params.owner}/${params.repo}/issues`
        : '/issues';

      return {
        method: 'GET',
        path,
        queryParams: {
          state: params.state || 'open',
          sort: 'created',
          direction: 'desc',
          per_page: params.limit || 30,
          since: params.timeRange?.start
        }
      };
    },

    /**
     * Search issues
     */
    searchIssues: (params: GitHubQueryParams, searchQuery: string): RestQuery => {
      const qualifiers = [];

      if (params.owner && params.repo) {
        qualifiers.push(`repo:${params.owner}/${params.repo}`);
      }

      if (params.state) {
        qualifiers.push(`state:${params.state}`);
      }

      if (params.timeRange?.start) {
        qualifiers.push(`created:>=${params.timeRange.start}`);
      }

      const q = [searchQuery, ...qualifiers].join(' ');

      return {
        method: 'GET',
        path: '/search/issues',
        queryParams: {
          q,
          sort: 'created',
          order: 'desc',
          per_page: params.limit || 30
        }
      };
    },

    /**
     * Get issue details
     */
    getIssue: (params: GitHubQueryParams, issueNumber: number): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}/issues/${issueNumber}`,
        queryParams: {}
      };
    }
  },

  /**
   * Pull Request Templates
   */
  pullRequests: {
    /**
     * List pull requests
     */
    listPRs: (params: GitHubQueryParams): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}/pulls`,
        queryParams: {
          state: params.state || 'open',
          sort: 'created',
          direction: 'desc',
          per_page: params.limit || 30
        }
      };
    },

    /**
     * Get pull request details
     */
    getPR: (params: GitHubQueryParams, prNumber: number): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}/pulls/${prNumber}`,
        queryParams: {}
      };
    }
  },

  /**
   * Commit Templates
   */
  commits: {
    /**
     * List commits
     */
    listCommits: (params: GitHubQueryParams): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}/commits`,
        queryParams: {
          since: params.timeRange?.start,
          until: params.timeRange?.end,
          per_page: params.limit || 30
        }
      };
    },

    /**
     * Get commit details
     */
    getCommit: (params: GitHubQueryParams, sha: string): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}/commits/${sha}`,
        queryParams: {}
      };
    }
  },

  /**
   * Branch Templates
   */
  branches: {
    /**
     * List branches
     */
    listBranches: (params: GitHubQueryParams): RestQuery => {
      if (!params.owner || !params.repo) {
        throw new Error('owner and repo are required');
      }
      return {
        method: 'GET',
        path: `/repos/${params.owner}/${params.repo}/branches`,
        queryParams: {
          per_page: params.limit || 30
        }
      };
    }
  }
};

/**
 * Template matcher for GitHub
 * Returns the appropriate template based on parsed intent
 */
export function matchGitHubTemplate(intent: ParsedIntent): {
  template: (params: GitHubQueryParams) => RestQuery;
  category: string;
  requiresRepo?: boolean;
} | null {
  // Match issues
  if (intent.entity === 'issue') {
    return {
      template: GitHubTemplates.issues.listIssues,
      category: 'issues',
      requiresRepo: false
    };
  }

  // Match pull requests
  if (intent.entity === 'pull request' || intent.entity === 'pr') {
    return {
      template: GitHubTemplates.pullRequests.listPRs,
      category: 'pull-requests',
      requiresRepo: true
    };
  }

  // Match commits
  if (intent.entity === 'commit') {
    return {
      template: GitHubTemplates.commits.listCommits,
      category: 'commits',
      requiresRepo: true
    };
  }

  // Match repositories
  if (intent.entity === 'repository' || intent.entity === 'repo') {
    return {
      template: GitHubTemplates.repositories.listRepos,
      category: 'repositories',
      requiresRepo: false
    };
  }

  // Match branches
  if (intent.entity === 'branch') {
    return {
      template: GitHubTemplates.branches.listBranches,
      category: 'branches',
      requiresRepo: true
    };
  }

  // No template match
  return null;
}
