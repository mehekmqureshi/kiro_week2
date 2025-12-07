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
 * Python parser using regex-based extraction
 * This is a simplified parser that extracts basic structural information
 */
export class PythonParser extends BaseParser {
  constructor() {
    super('python');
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

    // Extract imports
    const imports = this.extractImports(content);
    
    // Extract module-level docstring (at the start of the file, possibly after whitespace)
    const docstringMatch = content.match(/^\s*"""([\s\S]*?)"""|\s*'''([\s\S]*?)'''/);
    const description = docstringMatch ? (docstringMatch[1] || docstringMatch[2]).trim() : '';

    return [{
      id: moduleId,
      name: moduleName,
      path: filePath,
      language: this.language,
      description: description || `Python module: ${moduleName}`,
      exports: this.extractExports(content),
      imports
    }];
  }

  extractFunctions(ast: any): FunctionInfo[] {
    const { content, moduleId } = ast;
    const functions: FunctionInfo[] = [];

    // Match function definitions: def function_name(params): with optional decorators
    const functionRegex = /(?:@\w+(?:\([^)]*\))?\s*)*\s*def\s+(\w+)\s*\(([^)]*)\)\s*(?:->\s*([^:]+))?\s*:/g;
    let match;

    while ((match = functionRegex.exec(content)) !== null) {
      const name = match[1];
      const paramsStr = match[2];
      const returnType = match[3]?.trim() || 'Any';

      // Skip private functions (starting with _) unless they're special methods
      const isPublic = !name.startsWith('_') || (name.startsWith('__') && name.endsWith('__'));

      const parameters = this.parseParameters(paramsStr);
      const signature = `def ${name}(${paramsStr})${returnType !== 'Any' ? ` -> ${returnType}` : ''}`;

      // Try to extract docstring
      const funcStart = match.index + match[0].length;
      const afterFunc = content.substring(funcStart);
      const docMatch = afterFunc.match(/^\s*"""([\s\S]*?)"""|^\s*'''([\s\S]*?)'''/);
      const description = docMatch ? (docMatch[1] || docMatch[2]).trim() : '';

      functions.push({
        id: this.generateId(),
        name,
        moduleId,
        signature,
        parameters,
        returnType,
        description,
        isPublic
      });
    }

    return functions;
  }

  extractClasses(ast: any): ClassInfo[] {
    const { content, moduleId } = ast;
    const classes: ClassInfo[] = [];

    // Match class definitions: class ClassName(BaseClass):
    const classRegex = /class\s+(\w+)(?:\(([^)]*)\))?\s*:/g;
    let match;

    while ((match = classRegex.exec(content)) !== null) {
      const name = match[1];
      const inheritance = match[2] || '';

      const classStart = match.index;
      const classEnd = this.findClassEnd(content, classStart);
      const classBody = content.substring(classStart, classEnd);

      // Extract docstring
      const docMatch = classBody.match(/class\s+\w+[^:]*:\s*"""([\s\S]*?)"""|class\s+\w+[^:]*:\s*'''([\s\S]*?)'''/);
      const description = docMatch ? (docMatch[1] || docMatch[2]).trim() : '';

      // Extract methods
      const methods = this.extractClassMethods(classBody, this.generateId());

      // Extract properties (simple attributes)
      const properties = this.extractClassProperties(classBody);

      // Parse inheritance
      const baseClasses = inheritance.split(',').map(s => s.trim()).filter(s => s);
      const extendsClass = baseClasses.length > 0 ? baseClasses[0] : null;

      classes.push({
        id: this.generateId(),
        name,
        moduleId,
        methods,
        properties,
        extends: extendsClass,
        implements: [],
        description: description || `Python class: ${name}`
      });
    }

    return classes;
  }

  extractAPIs(ast: any): APIEndpoint[] {
    const { content, moduleId } = ast;
    const apis: APIEndpoint[] = [];

    // Flask routes: @app.route('/path', methods=['GET'])
    const flaskRegex = /@app\.route\(['"]([^'"]+)['"](?:,\s*methods\s*=\s*\[([^\]]+)\])?\)\s*def\s+(\w+)/g;
    let match;

    while ((match = flaskRegex.exec(content)) !== null) {
      const path = match[1];
      const methodsStr = match[2] || 'GET';
      const handler = match[3];

      const methods = methodsStr.split(',').map(m => m.trim().replace(/['"]/g, ''));

      for (const method of methods) {
        if (['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
          apis.push({
            id: this.generateId(),
            method: method as any,
            path,
            handler,
            parameters: [],
            responses: [],
            description: `Flask endpoint: ${method} ${path}`
          });
        }
      }
    }

    // FastAPI routes: @app.get('/path')
    const fastApiRegex = /@app\.(get|post|put|delete|patch)\(['"]([^'"]+)['"]\)\s*(?:async\s+)?def\s+(\w+)/g;
    while ((match = fastApiRegex.exec(content)) !== null) {
      const method = match[1].toUpperCase();
      const path = match[2];
      const handler = match[3];

      apis.push({
        id: this.generateId(),
        method: method as any,
        path,
        handler,
        parameters: [],
        responses: [],
        description: `FastAPI endpoint: ${method} ${path}`
      });
    }

    return apis;
  }

  private extractImports(content: string) {
    const imports = [];
    
    // Match: import module
    const importRegex = /^import\s+([\w.]+)(?:\s+as\s+\w+)?/gm;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      imports.push({ module: match[1], items: [] });
    }

    // Match: from module import item1, item2
    const fromImportRegex = /^from\s+([\w.]+)\s+import\s+([^#\n]+)/gm;
    while ((match = fromImportRegex.exec(content)) !== null) {
      const module = match[1];
      const items = match[2].split(',').map(s => s.trim().split(/\s+as\s+/)[0]);
      imports.push({ module, items });
    }

    return imports;
  }

  private extractExports(content: string): string[] {
    const exports: string[] = [];

    // Look for __all__ definition
    const allMatch = content.match(/__all__\s*=\s*\[([^\]]+)\]/);
    if (allMatch) {
      const items = allMatch[1].split(',').map(s => s.trim().replace(/['"]/g, ''));
      exports.push(...items);
    } else {
      // Extract top-level function and class names (not starting with _)
      const funcRegex = /^def\s+([a-zA-Z]\w*)/gm;
      let match;
      while ((match = funcRegex.exec(content)) !== null) {
        if (!match[1].startsWith('_')) {
          exports.push(match[1]);
        }
      }

      const classRegex = /^class\s+([a-zA-Z]\w*)/gm;
      while ((match = classRegex.exec(content)) !== null) {
        if (!match[1].startsWith('_')) {
          exports.push(match[1]);
        }
      }
    }

    return exports;
  }

  private parseParameters(paramsStr: string): ParameterInfo[] {
    if (!paramsStr.trim()) return [];

    return paramsStr.split(',').map(param => {
      const trimmed = param.trim();
      if (!trimmed || trimmed === 'self' || trimmed === 'cls') {
        return null;
      }

      // Parse: name: type = default
      const match = trimmed.match(/^(\w+)(?:\s*:\s*([^=]+))?(?:\s*=\s*(.+))?$/);
      if (!match) return null;

      const name = match[1];
      const type = match[2]?.trim() || 'Any';
      const defaultValue = match[3]?.trim();

      return {
        name,
        type,
        optional: !!defaultValue,
        defaultValue
      };
    }).filter(p => p !== null) as ParameterInfo[];
  }

  private findClassEnd(content: string, classStart: number): number {
    const lines = content.substring(classStart).split('\n');
    let indentLevel = -1;
    let currentPos = classStart;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (i === 0) {
        // First line is the class definition
        currentPos += line.length + 1;
        continue;
      }

      if (!trimmed || trimmed.startsWith('#')) {
        currentPos += line.length + 1;
        continue;
      }

      const currentIndent = line.length - line.trimStart().length;

      if (indentLevel === -1) {
        indentLevel = currentIndent;
      } else if (currentIndent < indentLevel && trimmed) {
        // Found a line with less indentation - class has ended
        return currentPos;
      }

      currentPos += line.length + 1;
    }

    return content.length;
  }

  private extractClassMethods(classBody: string, classId: string): FunctionInfo[] {
    const methods: FunctionInfo[] = [];
    const methodRegex = /def\s+(\w+)\s*\(([^)]*)\)\s*(?:->\s*([^:]+))?\s*:/g;
    let match;

    while ((match = methodRegex.exec(classBody)) !== null) {
      const name = match[1];
      const paramsStr = match[2];
      const returnType = match[3]?.trim() || 'Any';

      const isPublic = !name.startsWith('_') || (name.startsWith('__') && name.endsWith('__'));
      const parameters = this.parseParameters(paramsStr);
      const signature = `def ${name}(${paramsStr})${returnType !== 'Any' ? ` -> ${returnType}` : ''}`;

      methods.push({
        id: this.generateId(),
        name,
        moduleId: classId,
        signature,
        parameters,
        returnType,
        description: '',
        isPublic
      });
    }

    return methods;
  }

  private extractClassProperties(classBody: string): PropertyInfo[] {
    const properties: PropertyInfo[] = [];
    
    // Match: self.property = value or self.property: type = value
    const propRegex = /self\.(\w+)(?:\s*:\s*([^=]+))?\s*=/g;
    let match;

    const seen = new Set<string>();
    while ((match = propRegex.exec(classBody)) !== null) {
      const name = match[1];
      if (seen.has(name)) continue;
      seen.add(name);

      const type = match[2]?.trim() || 'Any';
      const isPublic = !name.startsWith('_');

      properties.push({ name, type, isPublic });
    }

    return properties;
  }
}
