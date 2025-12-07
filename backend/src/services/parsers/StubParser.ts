import { BaseParser } from './BaseParser';
import {
  ParseResult,
  ModuleInfo,
  FunctionInfo,
  ClassInfo,
  APIEndpoint
} from '../../types/parser';

/**
 * Stub parser for testing - provides basic structure without actual parsing
 */
export class StubParser extends BaseParser {
  constructor(language: string) {
    super(language);
  }

  async parse(filePath: string, content: string): Promise<ParseResult> {
    const moduleId = this.generateId();
    const moduleName = this.getModuleName(filePath);

    return {
      modules: [{
        id: moduleId,
        name: moduleName,
        path: filePath,
        language: this.language,
        description: `Module: ${moduleName}`,
        exports: [],
        imports: []
      }],
      functions: [],
      classes: [],
      apis: []
    };
  }

  extractModules(ast: any): ModuleInfo[] {
    return [];
  }

  extractFunctions(ast: any): FunctionInfo[] {
    return [];
  }

  extractClasses(ast: any): ClassInfo[] {
    return [];
  }

  extractAPIs(ast: any): APIEndpoint[] {
    return [];
  }
}
