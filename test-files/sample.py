"""
Sample Python module for testing
"""

def hello_world():
    """Print hello world"""
    print("Hello, World!")

class Calculator:
    """A simple calculator class"""
    
    def add(self, a: int, b: int) -> int:
        """Add two numbers"""
        return a + b
    
    def subtract(self, a: int, b: int) -> int:
        """Subtract two numbers"""
        return a - b

if __name__ == "__main__":
    hello_world()
    calc = Calculator()
    print(calc.add(5, 3))
