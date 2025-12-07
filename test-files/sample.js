/**
 * Sample JavaScript module for testing
 */

/**
 * Greet a person
 * @param {string} name - The person's name
 * @returns {string} Greeting message
 */
function greet(name) {
  return `Hello, ${name}!`;
}

/**
 * Calculator class
 */
class Calculator {
  /**
   * Add two numbers
   * @param {number} a - First number
   * @param {number} b - Second number
   * @returns {number} Sum
   */
  add(a, b) {
    return a + b;
  }

  /**
   * Multiply two numbers
   */
  multiply(a, b) {
    return a * b;
  }
}

module.exports = { greet, Calculator };
