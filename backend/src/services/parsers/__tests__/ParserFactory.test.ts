import { ParserFactory } from '../ParserFactory';
import { StubParser } from '../StubParser';

describe('ParserFactory', () => {
  let factory: ParserFactory;

  beforeEach(() => {
    factory = new ParserFactory();
  });

  describe('detectLanguage', () => {
    it('should detect Python files', () => {
      expect(factory.detectLanguage('test.py')).toBe('python');
      expect(factory.detectLanguage('/path/to/module.py')).toBe('python');
    });

    it('should detect Java files', () => {
      expect(factory.detectLanguage('Main.java')).toBe('java');
      expect(factory.detectLanguage('/src/com/example/App.java')).toBe('java');
    });

    it('should detect JavaScript files', () => {
      expect(factory.detectLanguage('app.js')).toBe('javascript');
      expect(factory.detectLanguage('component.jsx')).toBe('javascript');
    });

    it('should detect TypeScript files', () => {
      expect(factory.detectLanguage('app.ts')).toBe('typescript');
      expect(factory.detectLanguage('component.tsx')).toBe('typescript');
    });

    it('should detect C# files', () => {
      expect(factory.detectLanguage('Program.cs')).toBe('csharp');
      expect(factory.detectLanguage('/src/Controllers/HomeController.cs')).toBe('csharp');
    });

    it('should detect Go files', () => {
      expect(factory.detectLanguage('main.go')).toBe('go');
      expect(factory.detectLanguage('/pkg/utils/helper.go')).toBe('go');
    });

    it('should return unknown for unsupported extensions', () => {
      expect(factory.detectLanguage('README.md')).toBe('unknown');
      expect(factory.detectLanguage('data.json')).toBe('unknown');
      expect(factory.detectLanguage('config.xml')).toBe('unknown');
    });

    it('should be case-insensitive', () => {
      expect(factory.detectLanguage('Test.PY')).toBe('python');
      expect(factory.detectLanguage('App.JS')).toBe('javascript');
    });
  });

  describe('registerParser and getParser', () => {
    it('should register and retrieve parsers', () => {
      const pythonParser = new StubParser('python');
      factory.registerParser('python', pythonParser);

      const retrieved = factory.getParser('python');
      expect(retrieved).toBe(pythonParser);
    });

    it('should return undefined for unregistered language', () => {
      const parser = factory.getParser('python');
      expect(parser).toBeUndefined();
    });

    it('should allow registering multiple parsers', () => {
      const pythonParser = new StubParser('python');
      const javaParser = new StubParser('java');
      
      factory.registerParser('python', pythonParser);
      factory.registerParser('java', javaParser);

      expect(factory.getParser('python')).toBe(pythonParser);
      expect(factory.getParser('java')).toBe(javaParser);
    });
  });

  describe('getParserForFile', () => {
    it('should get parser based on file extension', () => {
      const pythonParser = new StubParser('python');
      const jsParser = new StubParser('javascript');
      
      factory.registerParser('python', pythonParser);
      factory.registerParser('javascript', jsParser);

      expect(factory.getParserForFile('test.py')).toBe(pythonParser);
      expect(factory.getParserForFile('app.js')).toBe(jsParser);
    });

    it('should return undefined for files with no registered parser', () => {
      const parser = factory.getParserForFile('test.py');
      expect(parser).toBeUndefined();
    });

    it('should return undefined for unknown file types', () => {
      const pythonParser = new StubParser('python');
      factory.registerParser('python', pythonParser);

      const parser = factory.getParserForFile('README.md');
      expect(parser).toBeUndefined();
    });
  });
});
