import { JavaScriptParser } from '../JavaScriptParser';

describe('JavaScriptParser', () => {
  let parser: JavaScriptParser;

  beforeEach(() => {
    parser = new JavaScriptParser();
  });

  describe('parse', () => {
    it('should parse a simple JavaScript module', async () => {
      const content = `
/**
 * Utility functions
 */

function add(a, b) {
  return a + b;
}
`;

      const result = await parser.parse('utils.js', content);

      expect(result.modules).toHaveLength(1);
      expect(result.modules[0].name).toBe('utils');
      expect(result.modules[0].language).toBe('javascript');
      expect(result.functions).toHaveLength(1);
    });
  });

  describe('extractModules', () => {
    it('should extract module with JSDoc', () => {
      const content = `
/**
 * This is a test module
 * with multiple lines
 */
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.js',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].description).toContain('This is a test module');
    });

    it('should extract ES6 imports', () => {
      const content = `
import { useState, useEffect } from 'react';
import axios from 'axios';
import * as utils from './utils';
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.js',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].imports).toHaveLength(3);
      expect(modules[0].imports[0]).toEqual({
        module: 'react',
        items: ['useState', 'useEffect']
      });
      expect(modules[0].imports[1]).toEqual({
        module: 'axios',
        items: ['axios']
      });
    });

    it('should extract CommonJS requires', () => {
      const content = `
const express = require('express');
const { Router } = require('express');
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.js',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].imports).toHaveLength(2);
      expect(modules[0].imports[0]).toEqual({
        module: 'express',
        items: ['express']
      });
      expect(modules[0].imports[1]).toEqual({
        module: 'express',
        items: ['Router']
      });
    });

    it('should extract exports', () => {
      const content = `
export function func1() {}
export const func2 = () => {};
export class MyClass {}
export { helper1, helper2 };
`;
      const modules = parser.extractModules({
        content,
        filePath: 'test.js',
        moduleId: 'test-id',
        moduleName: 'test'
      });

      expect(modules[0].exports).toContain('func1');
      expect(modules[0].exports).toContain('func2');
      expect(modules[0].exports).toContain('MyClass');
      expect(modules[0].exports).toContain('helper1');
      expect(modules[0].exports).toContain('helper2');
    });
  });

  describe('extractFunctions', () => {
    it('should extract function declarations', () => {
      const content = `
function greet(name) {
  return \`Hello \${name}\`;
}
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(1);
      expect(functions[0].name).toBe('greet');
      expect(functions[0].parameters).toHaveLength(1);
      expect(functions[0].parameters[0].name).toBe('name');
    });

    it('should extract TypeScript function with types', () => {
      const content = `
function add(a: number, b: number): number {
  return a + b;
}
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions[0].returnType).toBe('number');
      expect(functions[0].parameters[0].type).toBe('number');
    });

    it('should extract arrow functions', () => {
      const content = `
const multiply = (a, b) => a * b;
const divide = (a: number, b: number): number => a / b;
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(2);
      expect(functions[0].name).toBe('multiply');
      expect(functions[1].name).toBe('divide');
      expect(functions[1].returnType).toBe('number');
    });

    it('should extract async functions', () => {
      const content = `
async function fetchData() {
  return await fetch('/api');
}

const getData = async () => {
  return data;
};
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions).toHaveLength(2);
      expect(functions[0].name).toBe('fetchData');
      expect(functions[1].name).toBe('getData');
    });

    it('should handle default parameters', () => {
      const content = `
function greet(name = 'World') {
  return \`Hello \${name}\`;
}
`;
      const functions = parser.extractFunctions({ content, moduleId: 'mod-1' });

      expect(functions[0].parameters[0].optional).toBe(true);
      expect(functions[0].parameters[0].defaultValue).toBe("'World'");
    });
  });

  describe('extractClasses', () => {
    it('should extract simple class', () => {
      const content = `
class Person {
  constructor(name) {
    this.name = name;
  }
}
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes).toHaveLength(1);
      expect(classes[0].name).toBe('Person');
    });

    it('should extract class with inheritance', () => {
      const content = `
class Student extends Person {
  constructor(name, grade) {
    super(name);
    this.grade = grade;
  }
}
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].extends).toBe('Person');
    });

    it('should extract class methods', () => {
      const content = `
class Calculator {
  add(a, b) {
    return a + b;
  }
  
  subtract(a: number, b: number): number {
    return a - b;
  }
}
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].methods.length).toBeGreaterThanOrEqual(2);
      const addMethod = classes[0].methods.find(m => m.name === 'add');
      const subtractMethod = classes[0].methods.find(m => m.name === 'subtract');
      
      expect(addMethod).toBeDefined();
      expect(subtractMethod).toBeDefined();
      expect(subtractMethod?.returnType).toBe('number');
    });

    it('should extract class properties', () => {
      const content = `
class Person {
  name: string;
  age: number;
  
  constructor(name: string, age: number) {
    this.name = name;
    this.age = age;
    this._private = 'secret';
  }
}
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].properties.length).toBeGreaterThan(0);
      const nameProp = classes[0].properties.find(p => p.name === 'name');
      expect(nameProp).toBeDefined();
    });

    it('should handle TypeScript implements', () => {
      const content = `
class MyClass implements Interface1, Interface2 {
  method() {}
}
`;
      const classes = parser.extractClasses({ content, moduleId: 'mod-1' });

      expect(classes[0].implements).toContain('Interface1');
      expect(classes[0].implements).toContain('Interface2');
    });
  });

  describe('extractAPIs', () => {
    it('should extract Express routes', () => {
      const content = `
app.get('/users', (req, res) => {});
app.post('/users', (req, res) => {});
router.delete('/users/:id', (req, res) => {});
`;
      const apis = parser.extractAPIs({ content, moduleId: 'mod-1' });

      expect(apis).toHaveLength(3);
      expect(apis[0].method).toBe('GET');
      expect(apis[0].path).toBe('/users');
      expect(apis[1].method).toBe('POST');
      expect(apis[2].method).toBe('DELETE');
    });

    it('should extract NestJS decorators', () => {
      const content = `
@Get('/items')
getItems() {}

@Post('/items')
createItem() {}

@Delete('/items/:id')
deleteItem() {}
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
