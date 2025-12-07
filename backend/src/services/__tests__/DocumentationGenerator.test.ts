import { DocumentationGenerator } from '../DocumentationGenerator';
import { AnalysisResult } from '../../types/analysis';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('DocumentationGenerator', () => {
  let generator: DocumentationGenerator;
  const testOutputDir = path.join(process.cwd(), 'tmp', 'test-docs');

  beforeEach(() => {
    generator = new DocumentationGenerator();
  });

  afterEach(async () => {
    try {
      await fs.rm(testOutputDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  const createMockAnalysis = (): AnalysisResult => ({
    modules: [
      {
        id: 'mod-1',
        name: 'UserService',
        path: '/source/services/UserService.py',
        language: 'python',
        description: 'User management service',
        exports: ['UserService', 'get_user'],
        imports: [
          { module: 'DatabaseConnection', items: ['DatabaseConnection'] }
        ]
      }
    ],
    functions: [
      {
        id: 'func-1',
        name: 'get_user',
        moduleId: 'mod-1',
        signature: 'def get_user(user_id: int) -> User',
        parameters: [{ name: 'user_id', type: 'int', optional: false }],
        returnType: 'User',
        description: 'Retrieve user by ID',
        isPublic: true
      }
    ],
    classes: [
      {
        id: 'class-1',
        name: 'UserService',
        moduleId: 'mod-1',
        methods: [],
        properties: [],
        extends: null,
        implements: [],
        description: 'Service for user operations'
      }
    ],
    apis: [
      {
        id: 'api-1',
        method: 'GET',
        path: '/api/users/:id',
        handler: 'get_user',
        parameters: [{ name: 'id', type: 'int', optional: false }],
        responses: [{ statusCode: 200, description: 'Success' }],
        description: 'Get user by ID'
      }
    ],
    dependencies: { nodes: [], edges: [] }
  });

  describe('generateDocumentation', () => {
    it('should generate README.md with all components', async () => {
      const analysis = createMockAnalysis();
      const files = await generator.generateDocumentation(analysis, testOutputDir);

      expect(files.length).toBeGreaterThan(0);
      
      const readmePath = path.join(testOutputDir, 'README.md');
      const readmeExists = await fs.access(readmePath).then(() => true).catch(() => false);
      expect(readmeExists).toBe(true);

      const content = await fs.readFile(readmePath, 'utf-8');
      
      // Should contain overview sections
      expect(content).toContain('# Project Documentation');
      expect(content).toContain('## Overview');
      expect(content).toContain('## Purpose');
      expect(content).toContain('## Module Structure');
      
      // Should contain all components section
      expect(content).toContain('## All Components');
      expect(content).toContain('### Functions');
      expect(content).toContain('### Classes');
      
      // Should list the function and class
      expect(content).toContain('get_user');
      expect(content).toContain('UserService');
    });

    it('should generate API.md when APIs exist', async () => {
      const analysis = createMockAnalysis();
      await generator.generateDocumentation(analysis, testOutputDir);

      const apiPath = path.join(testOutputDir, 'API.md');
      const apiExists = await fs.access(apiPath).then(() => true).catch(() => false);
      expect(apiExists).toBe(true);

      const content = await fs.readFile(apiPath, 'utf-8');
      
      // Should contain API documentation
      expect(content).toContain('# API Specification');
      expect(content).toContain('## Endpoint Summary');
      expect(content).toContain('GET');
      expect(content).toContain('/api/users/:id');
      expect(content).toContain('get_user');
    });

    it('should generate module documentation with hyperlinks', async () => {
      const analysis = createMockAnalysis();
      await generator.generateDocumentation(analysis, testOutputDir);

      const modulePath = path.join(testOutputDir, 'root', 'UserService.md');
      const content = await fs.readFile(modulePath, 'utf-8');

      // Should contain anchors
      expect(content).toContain('{#');
      
      // Should contain function documentation
      expect(content).toContain('## Functions');
      expect(content).toContain('get_user');
      
      // Should contain class documentation
      expect(content).toContain('## Classes');
      expect(content).toContain('UserService');
    });

    it('should clean module paths (remove GUIDs)', async () => {
      const analysis = createMockAnalysis();
      analysis.modules[0].path = '/tmp/sessions/abc-123-def-456/source/services/UserService.py';
      
      await generator.generateDocumentation(analysis, testOutputDir);

      const readmePath = path.join(testOutputDir, 'README.md');
      const content = await fs.readFile(readmePath, 'utf-8');

      // Should not contain GUID
      expect(content).not.toMatch(/[a-f0-9]{8}-[a-f0-9]{4}/);
      
      // Should contain clean path
      expect(content).toContain('source/services/UserService.py');
    });
  });
});
