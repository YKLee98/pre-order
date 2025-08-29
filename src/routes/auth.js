const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const logger = require('../utils/logger');

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        logger.info(`Login attempt for user: ${username}`);
        
        let user = await User.findOne({ username });
        
        if (!user && username === 'admin') {
            logger.info('Admin user not found, creating default admin');
            user = new User({
                username: 'admin',
                password: 'admin123',
                role: 'admin'
            });
            await user.save();
            logger.info('Default admin user created');
            user = await User.findOne({ username: 'admin' });
        }
        
        if (!user) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
        
        const isValidPassword = await user.comparePassword(password);
        
        if (!isValidPassword) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
        
        const jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
        const token = jwt.sign(
            { 
                id: user._id, 
                username: user.username,
                role: user.role 
            },
            jwtSecret,
            { expiresIn: '24h' }
        );
        
        user.lastLogin = new Date();
        await user.save();
        
        res.json({
            success: true,
            token,
            user: {
                id: user._id,
                username: user.username,
                role: user.role,
                settings: user.settings
            }
        });
    } catch (error) {
        logger.error('Login error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/register', async (req, res) => {
    try {
        const { username, password, role = 'moderator' } = req.body;
        
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ success: false, error: 'Username already exists' });
        }
        
        const user = new User({
            username,
            password,
            role
        });
        
        await user.save();
        
        res.json({
            success: true,
            message: 'User created successfully'
        });
    } catch (error) {
        logger.error('Registration error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/change-password', async (req, res) => {
    try {
        const { username, currentPassword, newPassword } = req.body;
        
        const user = await User.findOne({ username });
        
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }
        
        const isValidPassword = await user.comparePassword(currentPassword);
        
        if (!isValidPassword) {
            return res.status(401).json({ success: false, error: 'Current password is incorrect' });
        }
        
        user.password = newPassword;
        await user.save();
        
        res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
        logger.error('Password change error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/verify', async (req, res) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
        return res.status(401).json({ success: false, error: 'No token provided' });
    }
    
    try {
        const jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
        const decoded = jwt.verify(token, jwtSecret);
        const user = await User.findById(decoded.id).select('-password');
        
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }
        
        res.json({
            success: true,
            user: {
                id: user._id,
                username: user.username,
                role: user.role,
                settings: user.settings
            }
        });
    } catch (error) {
        res.status(401).json({ success: false, error: 'Invalid token' });
    }
});

module.exports = router;