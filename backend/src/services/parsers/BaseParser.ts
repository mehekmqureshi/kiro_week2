import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import {
  LanguageParser,
  ParseResult,
  ModuleInfo,
  FunctionInfo,
  ClassInfo,
  APIEndpoint
} from '../../types/parser';

export abstract class BaseParser implements LanguageParser {
  protected language: string;

  constructor(language: string) {
    this.language = language;
  }

  abstract parse(filePath: string, content: string): Promise<ParseResult>;
  abstract extractModules(ast: any): ModuleInfo[];
  abstract extractFunctions(ast: any): FunctionInfo[];
  abstract extractClasses(ast: any): ClassInfo[];
  abstract extractAPIs(ast: any): APIEndpoint[];

  protected generateId(): string {
    return uuidv4();
  }

  protected getModuleName(filePath: string): string {
    return path.basename(filePath, path.extname(filePath));
  }

  protected extractComments(node: any): string {
    // Base implementation - can be overridden by specific parsers
    return '';
  }
}
