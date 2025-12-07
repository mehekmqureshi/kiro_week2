export interface ImportInfo {
  module: string;
  items: string[];
}

export interface ParameterInfo {
  name: string;
  type: string;
  optional?: boolean;
  defaultValue?: string;
}

export interface PropertyInfo {
  name: string;
  type: string;
  isPublic: boolean;
}

export interface ModuleInfo {
  id: string;
  name: string;
  path: string;
  language: string;
  description: string;
  exports: string[];
  imports: ImportInfo[];
}

export interface FunctionInfo {
  id: string;
  name: string;
  moduleId: string;
  signature: string;
  parameters: ParameterInfo[];
  returnType: string;
  description: string;
  isPublic: boolean;
  dependencies?: {
    internal: string[];  // Functions/classes called within this function
    external: string[];  // External APIs, file system, database calls
  };
  callSites?: {
    calledBy: string[];  // IDs of functions that call this one
    locations: Array<{ file: string; line: number }>;
  };
}

export interface ClassInfo {
  id: string;
  name: string;
  moduleId: string;
  methods: FunctionInfo[];
  properties: PropertyInfo[];
  extends: string | null;
  implements: string[];
  description: string;
}

export interface APIEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  handler: string;
  parameters: ParameterInfo[];
  requestBody?: SchemaInfo;
  responses: ResponseInfo[];
  description: string;
}

export interface SchemaInfo {
  type: string;
  properties: Record<string, any>;
}

export interface ResponseInfo {
  statusCode: number;
  description: string;
  schema?: SchemaInfo;
}

export interface ParseResult {
  modules: ModuleInfo[];
  functions: FunctionInfo[];
  classes: ClassInfo[];
  apis: APIEndpoint[];
}

export interface LanguageParser {
  parse(filePath: string, content: string): Promise<ParseResult>;
  extractModules(ast: any): ModuleInfo[];
  extractFunctions(ast: any): FunctionInfo[];
  extractClasses(ast: any): ClassInfo[];
  extractAPIs(ast: any): APIEndpoint[];
}
