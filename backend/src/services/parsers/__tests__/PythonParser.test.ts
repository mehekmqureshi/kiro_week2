import { PythonParser } from '../PythonParser';

describe('PythonParser', () => {
  let parser: PythonParser;

  beforeEach(() => {
    parser = new PythonParser();
  });

  describe('parse', () => {
    it('should parse a simple Python module', async () => {
      const content = `
"""Module docstring"""

def hello():
    """Say hello"""
    print("Hello")
`;

      const result = await parser.parse('test.py', content);

      expect(result.modules).toHaveLength(1);
      expect(result.modules[0].name).toBe('test');
      expect(result.modules[0].language).toBe('python');
      expect(result.modules[0].description).toBe('Module docstring');
    });
  });

  describe('extractModules', () => {
    it('should extract module with docstring', () => {
      const content = `"""This is a test module"""`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.py',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules).toHaveLength(1);
      expect(modules[0].description).toBe('This is a test module');
    });

    it('should extract imports', () => {
      const content = `
import os
import sys
from typing import List, Dict
from pathlib import Path
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.py',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].imports).toHaveLength(4);
      expect(modules[0].imports[0]).toEqual({ module: 'os', items: [] });
      expect(modules[0].imports[2]).toEqual({ module: 'typing', items: ['List', 'Dict'] });
    });

    it('should extract exports from __all__', () => {
      const content = `
__all__ = ['function1', 'Class1', 'function2']

def function1():
    pass

class Class1:
    pass
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.py',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].exports).toEqual(['function1', 'Class1', 'function2']);
    });

    it('should extract public functions and classes as exports when no __all__', () => {
      const content = `
def public_func():
    pass

def _private_func():
    pass

class PublicClass:
    pass

class _PrivateClass:
    pass
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.py',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].exports).toContain('public_func');
      expect(modules[0].exports).toContain('PublicClass');
      expect(modules[0].exports).not.toContain('_private_func');
      expect(modules[0].exports).not.toContain('_PrivateClass');
    });
  });

  describe('extractFunctions', () => {
    it('should extract simple function', () => {
      const content = `
def greet(name):
    """Greet someone"""
    return f"Hello {name}"
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(1);
      expect(functions[0].name).toBe('greet');
      expect(functions[0].parameters).toHaveLength(1);
      expect(functions[0].parameters[0].name).toBe('name');
      expect(functions[0].isPublic).toBe(true);
    });

    it('should extract function with type hints', () => {
      const content = `
def add(a: int, b: int) -> int:
    return a + b
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(1);
      expect(functions[0].name).toBe('add');
      expect(functions[0].returnType).toBe('int');
      expect(functions[0].parameters).toHaveLength(2);
      expect(functions[0].parameters[0]).toEqual({
        name: 'a',
        type: 'int',
        optional: false
      });
    });

    it('should extract function with default parameters', () => {
      const content = `
def greet(name: str, greeting: str = "Hello") -> str:
    return f"{greeting} {name}"
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions[0].parameters).toHaveLength(2);
      expect(functions[0].parameters[1]).toEqual({
        name: 'greeting',
        type: 'str',
        optional: true,
        defaultValue: '"Hello"'
      });
    });

    it('should mark private functions correctly', () => {
      const content = `
def public_func():
    pass

def _private_func():
    pass

def __special__():
    pass
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(3);
      expect(functions.find(f => f.name === 'public_func')?.isPublic).toBe(true);
      expect(functions.find(f => f.name === '_private_func')?.isPublic).toBe(false);
      expect(functions.find(f => f.name === '__special__')?.isPublic).toBe(true);
    });

    it('should handle decorators', () => {
      const content = `
@decorator
def decorated_func():
    pass

@app.route('/test')
def route_func():
    pass
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(2);
      expect(functions[0].name).toBe('decorated_func');
      expect(functions[1].name).toBe('route_func');
    });
  });

  describe('extractClasses', () => {
    it('should extract simple class', () => {
      const content = `
class Person:
    """A person class"""
    pass
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes).toHaveLength(1);
      expect(classes[0].name).toBe('Person');
      expect(classes[0].description).toBe('A person class');
    });

    it('should extract class with inheritance', () => {
      const content = `
class Student(Person):
    pass
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].extends).toBe('Person');
    });

    it('should extract class methods', () => {
      const content = `
class Calculator:
    def add(self, a: int, b: int) -> int:
        return a + b
    
    def subtract(self, a: int, b: int) -> int:
        return a - b
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].methods).toHaveLength(2);
      expect(classes[0].methods[0].name).toBe('add');
      expect(classes[0].methods[1].name).toBe('subtract');
    });

    it('should extract class properties', () => {
      const content = `
class Person:
    def __init__(self, name: str, age: int):
        self.name = name
        self.age = age
        self._private = "secret"
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].properties.length).toBeGreaterThanOrEqual(2);
      const namesProp = classes[0].properties.find(p => p.name === 'name');
      const privateProp = classes[0].properties.find(p => p.name === '_private');
      
      expect(namesProp?.isPublic).toBe(true);
      expect(privateProp?.isPublic).toBe(false);
    });
  });

  describe('extractAPIs', () => {
    it('should extract Flask routes', () => {
      const content = `
@app.route('/users', methods=['GET', 'POST'])
def users():
    pass

@app.route('/user/<id>')
def get_user():
    pass
`;
      const apis = parser.extractAPIs({ content, moduleId: 'mod-1' });

      expect(apis.length).toBeGreaterThanOrEqual(2);
      
      const getUserApi = apis.find(a => a.path === '/users' && a.method === 'GET');
      const postUserApi = apis.find(a => a.path === '/users' && a.method === 'POST');
      
      expect(getUserApi).toBeDefined();
      expect(postUserApi).toBeDefined();
      expect(getUserApi?.handler).toBe('users');
    });

    it('should extract FastAPI routes', () => {
      const content = `
@app.get('/items')
async def get_items():
    pass

@app.post('/items')
async def create_item():
    pass

@app.delete('/items/{id}')
def delete_item():
    pass
`;
      const apis = parser.extractAPIs({ content, moduleId: 'mod-1' });

      expect(apis).toHaveLength(3);
      expect(apis[0].method).toBe('GET');
      expect(apis[0].path).toBe('/items');
      expect(apis[1].method).toBe('POST');
      expect(apis[2].method).toBe('DELETE');
    });
  });
});
