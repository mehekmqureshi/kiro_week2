"""
Comprehensive test module for documentation generation
This module demonstrates various Python features
"""

import os
import sys
from typing import List, Dict, Optional
from dataclasses import dataclass

# External dependencies
import requests
import json

@dataclass
class User:
    """User data model"""
    id: int
    name: str
    email: str
    active: bool = True

class DatabaseConnection:
    """
    Database connection manager
    Handles connections to PostgreSQL database
    """
    
    def __init__(self, host: str, port: int = 5432):
        """Initialize database connection"""
        self.host = host
        self.port = port
        self._connection = None
    
    def connect(self) -> bool:
        """Establish database connection"""
        # Simulated connection
        self._connection = f"Connected to {self.host}:{self.port}"
        return True
    
    def disconnect(self) -> None:
        """Close database connection"""
        self._connection = None
    
    def execute_query(self, query: str) -> List[Dict]:
        """Execute SQL query and return results"""
        # Simulated query execution
        return [{"result": "data"}]

class UserService:
    """
    Service layer for user operations
    Provides business logic for user management
    """
    
    def __init__(self, db: DatabaseConnection):
        """Initialize user service with database connection"""
        self.db = db
        self.cache = {}
    
    def get_user(self, user_id: int) -> Optional[User]:
        """
        Retrieve user by ID
        Checks cache first, then queries database
        """
        if user_id in self.cache:
            return self.cache[user_id]
        
        result = self.db.execute_query(f"SELECT * FROM users WHERE id = {user_id}")
        if result:
            user = User(**result[0])
            self.cache[user_id] = user
            return user
        return None
    
    def create_user(self, name: str, email: str) -> User:
        """Create new user in database"""
        user_id = len(self.cache) + 1
        user = User(id=user_id, name=name, email=email)
        self.cache[user_id] = user
        return user
    
    def update_user(self, user_id: int, **kwargs) -> bool:
        """Update user information"""
        user = self.get_user(user_id)
        if user:
            for key, value in kwargs.items():
                setattr(user, key, value)
            return True
        return False
    
    def delete_user(self, user_id: int) -> bool:
        """Remove user from database"""
        if user_id in self.cache:
            del self.cache[user_id]
            return True
        return False

def validate_email(email: str) -> bool:
    """
    Validate email format
    Returns True if email is valid
    """
    return '@' in email and '.' in email

def send_notification(user: User, message: str) -> bool:
    """
    Send notification to user
    Uses external API for email delivery
    """
    try:
        response = requests.post(
            'https://api.notifications.com/send',
            json={'email': user.email, 'message': message}
        )
        return response.status_code == 200
    except Exception as e:
        print(f"Failed to send notification: {e}")
        return False

def calculate_user_score(user: User) -> float:
    """
    Calculate user engagement score
    Based on activity and profile completeness
    """
    score = 0.0
    if user.active:
        score += 50.0
    if user.email:
        score += 25.0
    if user.name:
        score += 25.0
    return score

# Flask API endpoints
from flask import Flask, request, jsonify

app = Flask(__name__)
db = DatabaseConnection('localhost')
user_service = UserService(db)

@app.route('/api/users', methods=['GET'])
def get_users():
    """Get all users"""
    return jsonify({'users': []})

@app.route('/api/users/<int:user_id>', methods=['GET'])
def get_user(user_id):
    """Get user by ID"""
    user = user_service.get_user(user_id)
    if user:
        return jsonify(user.__dict__)
    return jsonify({'error': 'User not found'}), 404

@app.route('/api/users', methods=['POST'])
def create_user():
    """Create new user"""
    data = request.json
    user = user_service.create_user(data['name'], data['email'])
    return jsonify(user.__dict__), 201

@app.route('/api/users/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    """Update user"""
    data = request.json
    success = user_service.update_user(user_id, **data)
    if success:
        return jsonify({'message': 'User updated'})
    return jsonify({'error': 'User not found'}), 404

@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    """Delete user"""
    success = user_service.delete_user(user_id)
    if success:
        return jsonify({'message': 'User deleted'})
    return jsonify({'error': 'User not found'}), 404

if __name__ == '__main__':
    app.run(debug=True)
