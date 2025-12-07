import * as path from 'path';
import { LanguageParser } from '../../types/parser';

export type Language = 'python' | 'java' | 'javascript' | 'typescript' | 'csharp' | 'go' | 'unknown';

export class ParserFactory {
  private parsers: Map<Language, LanguageParser> = new Map();

  /**
   * Register a parser for a specific language
   */
  registerParser(language: Language, parser: LanguageParser): void {
    this.parsers.set(language, parser);
  }

  /**
   * Detect language from file extension
   */
  detectLanguage(filePath: string): Language {
    const ext = path.extname(filePath).toLowerCase();
    
    switch (ext) {
      case '.py':
        return 'python';
      case '.java':
        return 'java';
      case '.js':
      case '.jsx':
        return 'javascript';
      case '.ts':
      case '.tsx':
        return 'typescript';
      case '.cs':
        return 'csharp';
      case '.go':
        return 'go';
      default:
        return 'unknown';
    }
  }

  /**
   * Get parser for a specific language
   */
  getParser(language: Language): LanguageParser | undefined {
    return this.parsers.get(language);
  }

  /**
   * Get parser for a file based on its extension
   */
  getParserForFile(filePath: string): LanguageParser | undefined {
    const language = this.detectLanguage(filePath);
    return this.getParser(language);
  }
}
