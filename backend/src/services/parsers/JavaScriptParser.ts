import { BaseParser } from './BaseParser';
import {
  ParseResult,
  ModuleInfo,
  FunctionInfo,
  ClassInfo,
  APIEndpoint,
  ParameterInfo,
  PropertyInfo
} from '../../types/parser';

/**
 * JavaScript/TypeScript parser using regex-based extraction
 */
export class JavaScriptParser extends BaseParser {
  constructor(language: 'javascript' | 'typescript' = 'javascript') {
    super(language);
  }

  async parse(filePath: string, content: string): Promise<ParseResult> {
    const moduleId = this.generateId();
    const moduleName = this.getModuleName(filePath);

    const modules = this.extractModules({ content, filePath, moduleId, moduleName });
    const functions = this.extractFunctions({ content, moduleId });
    const classes = this.extractClasses({ content, moduleId });
    const apis = this.extractAPIs({ content, moduleId });

    return { modules, functions, classes, apis };
  }

  extractModules(ast: any): ModuleInfo[] {
    const { content, filePath, moduleId, moduleName } = ast;

    const imports = this.extractImports(content);
    const exports = this.extractExports(content);

    // Extract JSDoc comment at top of file (possibly after whitespace)
    const docMatch = content.match(/^\s*\/\*\*([\s\S]*?)\*\//);
    const description = docMatch ? this.cleanJSDoc(docMatch[1]) : '';

    return [{
      id: moduleId,
      name: moduleName,
      path: filePath,
      language: this.language,
      description: description || `${this.language} module: ${moduleName}`,
      exports,
      imports
    }];
  }

  extractFunctions(ast: any): FunctionInfo[] {
    const { content, moduleId } = ast;
    const functions: FunctionInfo[] = [];

    // Match function declarations: function name(params): returnType
    const funcRegex = /(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)(?:\s*:\s*([^{]+))?/g;
    let match;

    while ((match = funcRegex.exec(content)) !== null) {
      const name = match[1];
      const paramsStr = match[2];
      const returnType = match[3]?.trim() || 'any';

      const parameters = this.parseParameters(paramsStr);
      const signature = `function ${name}(${paramsStr})${returnType !== 'any' ? `: ${returnType}` : ''}`;

      functions.push({
        id: this.generateId(),
        name,
        moduleId,
        signature,
        parameters,
        returnType,
        description: this.extractJSDocBefore(content, match.index),
        isPublic: true
      });
    }

    // Match arrow functions: const name = (params) => {}
    const arrowRegex = /(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s+)?\(([^)]*)\)(?:\s*:\s*([^=]+))?\s*=>/g;
    while ((match = arrowRegex.exec(content)) !== null) {
      const name = match[1];
      const paramsStr = match[2];
      const returnType = match[3]?.trim() || 'any';

      const parameters = this.parseParameters(paramsStr);
      const signature = `const ${name} = (${paramsStr})${returnType !== 'any' ? `: ${returnType}` : ''} =>`;

      functions.push({
        id: this.generateId(),
        name,
        moduleId,
        signature,
        parameters,
        returnType,
        description: this.extractJSDocBefore(content, match.index),
        isPublic: true
      });
    }

    return functions;
  }

  extractClasses(ast: any): ClassInfo[] {
    const { content, moduleId } = ast;
    const classes: ClassInfo[] = [];

    // Match class declarations: class Name extends Base
    const classRegex = /(?:export\s+)?class\s+(\w+)(?:\s+extends\s+(\w+))?(?:\s+implements\s+([^{]+))?\s*{/g;
    let match;

    while ((match = classRegex.exec(content)) !== null) {
      const name = match[1];
      const extendsClass = match[2] || null;
      const implementsStr = match[3] || '';

      const classStart = match.index;
      const classEnd = this.findClassEnd(content, classStart);
      const classBody = content.substring(classStart, classEnd);

      const description = this.extractJSDocBefore(content, classStart);
      const methods = this.extractClassMethods(classBody, this.generateId());
      const properties = this.extractClassProperties(classBody);

      const implementsList = implementsStr
        .split(',')
        .map(s => s.trim())
        .filter(s => s);

      classes.push({
        id: this.generateId(),
        name,
        moduleId,
        methods,
        properties,
        extends: extendsClass,
        implements: implementsList,
        description: description || `${this.language} class: ${name}`
      });
    }

    return classes;
  }

  extractAPIs(ast: any): APIEndpoint[] {
    const { content, moduleId } = ast;
    const apis: APIEndpoint[] = [];

    // Express routes: app.get('/path', handler) or router.get('/path', handler)
    const expressRegex = /(?:app|router)\.(get|post|put|delete|patch)\s*\(\s*['"]([^'"]+)['"]/g;
    let match;

    while ((match = expressRegex.exec(content)) !== null) {
      const method = match[1].toUpperCase();
      const path = match[2];

      apis.push({
        id: this.generateId(),
        method: method as any,
        path,
        handler: 'handler',
        parameters: [],
        responses: [],
        description: `Express endpoint: ${method} ${path}`
      });
    }

    // NestJS decorators: @Get('/path'), @Post('/path')
    const nestRegex = /@(Get|Post|Put|Delete|Patch)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = nestRegex.exec(content)) !== null) {
      const method = match[1].toUpperCase();
      const path = match[2];

      apis.push({
        id: this.generateId(),
        method: method as any,
        path,
        handler: 'handler',
        parameters: [],
        responses: [],
        description: `NestJS endpoint: ${method} ${path}`
      });
    }

    return apis;
  }

  private extractImports(content: string) {
    const imports = [];

    // ES6 imports: import { a, b } from 'module'
    const es6Regex = /import\s+(?:{([^}]+)}|(\w+)|\*\s+as\s+(\w+))\s+from\s+['"]([^'"]+)['"]/g;
    let match;

    while ((match = es6Regex.exec(content)) !== null) {
      const namedImports = match[1];
      const defaultImport = match[2];
      const namespaceImport = match[3];
      const module = match[4];

      const items = [];
      if (namedImports) {
        items.push(...namedImports.split(',').map(s => s.trim()));
      }
      if (defaultImport) {
        items.push(defaultImport);
      }
      if (namespaceImport) {
        items.push(namespaceImport);
      }

      imports.push({ module, items });
    }

    // CommonJS require: const x = require('module')
    const requireRegex = /(?:const|let|var)\s+(?:{([^}]+)}|(\w+))\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = requireRegex.exec(content)) !== null) {
      const destructured = match[1];
      const variable = match[2];
      const module = match[3];

      const items = destructured
        ? destructured.split(',').map(s => s.trim())
        : variable ? [variable] : [];

      imports.push({ module, items });
    }

    return imports;
  }

  private extractExports(content: string): string[] {
    const exports: string[] = [];

    // Named exports: export { a, b }
    const namedExportRegex = /export\s+{([^}]+)}/g;
    let match;

    while ((match = namedExportRegex.exec(content)) !== null) {
      const items = match[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]);
      exports.push(...items);
    }

    // Export declarations: export function name, export class Name
    const declRegex = /export\s+(?:function|class|const|let|var)\s+(\w+)/g;
    while ((match = declRegex.exec(content)) !== null) {
      exports.push(match[1]);
    }

    // Default export
    if (content.includes('export default')) {
      exports.push('default');
    }

    return exports;
  }

  private parseParameters(paramsStr: string): ParameterInfo[] {
    if (!paramsStr.trim()) return [];

    return paramsStr.split(',').map(param => {
      const trimmed = param.trim();
      if (!trimmed) return null;

      // Parse: name: type = default or name = default
      const match = trimmed.match(/^(\w+)(?:\s*:\s*([^=]+))?(?:\s*=\s*(.+))?$/);
      if (!match) return null;

      const name = match[1];
      const type = match[2]?.trim() || 'any';
      const defaultValue = match[3]?.trim();

      return {
        name,
        type,
        optional: !!defaultValue || trimmed.includes('?'),
        defaultValue
      };
    }).filter(p => p !== null) as ParameterInfo[];
  }

  private findClassEnd(content: string, classStart: number): number {
    let braceCount = 0;
    let inClass = false;

    for (let i = classStart; i < content.length; i++) {
      const char = content[i];

      if (char === '{') {
        braceCount++;
        inClass = true;
      } else if (char === '}') {
        braceCount--;
        if (inClass && braceCount === 0) {
          return i + 1;
        }
      }
    }

    return content.length;
  }

  private extractClassMethods(classBody: string, classId: string): FunctionInfo[] {
    const methods: FunctionInfo[] = [];

    // Match method definitions: methodName(params): returnType
    const methodRegex = /(?:async\s+)?(\w+)\s*\(([^)]*)\)(?:\s*:\s*([^{]+))?/g;
    let match;

    while ((match = methodRegex.exec(classBody)) !== null) {
      const name = match[1];
      
      // Skip constructor and common keywords
      if (['class', 'if', 'for', 'while', 'switch'].includes(name)) {
        continue;
      }

      const paramsStr = match[2];
      const returnType = match[3]?.trim() || 'any';

      const parameters = this.parseParameters(paramsStr);
      const signature = `${name}(${paramsStr})${returnType !== 'any' ? `: ${returnType}` : ''}`;

      methods.push({
        id: this.generateId(),
        name,
        moduleId: classId,
        signature,
        parameters,
        returnType,
        description: '',
        isPublic: !name.startsWith('_')
      });
    }

    return methods;
  }

  private extractClassProperties(classBody: string): PropertyInfo[] {
    const properties: PropertyInfo[] = [];

    // Match property declarations: propertyName: type or this.propertyName
    const propRegex = /(?:public|private|protected)?\s*(\w+)(?:\s*:\s*([^;=]+))?(?:\s*=)?/g;
    const thisRegex = /this\.(\w+)/g;
    
    let match;
    const seen = new Set<string>();

    // Extract declared properties
    while ((match = propRegex.exec(classBody)) !== null) {
      const name = match[1];
      
      // Skip methods and keywords
      if (seen.has(name) || ['constructor', 'function', 'class', 'return'].includes(name)) {
        continue;
      }

      const type = match[2]?.trim() || 'any';
      const isPublic = !name.startsWith('_');

      // Only add if it looks like a property (followed by : or = or ;)
      const nextChar = classBody[match.index + match[0].length];
      if (nextChar === ':' || nextChar === '=' || nextChar === ';') {
        seen.add(name);
        properties.push({ name, type, isPublic });
      }
    }

    // Extract this.property assignments
    while ((match = thisRegex.exec(classBody)) !== null) {
      const name = match[1];
      if (!seen.has(name)) {
        seen.add(name);
        properties.push({
          name,
          type: 'any',
          isPublic: !name.startsWith('_')
        });
      }
    }

    return properties;
  }

  private extractJSDocBefore(content: string, position: number): string {
    const before = content.substring(Math.max(0, position - 500), position);
    const match = before.match(/\/\*\*([\s\S]*?)\*\/\s*$/);
    return match ? this.cleanJSDoc(match[1]) : '';
  }

  private cleanJSDoc(jsdoc: string): string {
    return jsdoc
      .split('\n')
      .map(line => line.replace(/^\s*\*\s?/, '').trim())
      .filter(line => !line.startsWith('@'))
      .join(' ')
      .trim();
  }
}
