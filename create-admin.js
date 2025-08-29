require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');

async function createAdmin() {
    try {
        // MongoDB 연결
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/kpop-preorder-manager', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        
        console.log('MongoDB connected successfully');
        
        // 기존 admin 계정 확인
        const existingAdmin = await User.findOne({ username: 'admin' });
        
        if (existingAdmin) {
            console.log('Admin user already exists, deleting...');
            await User.deleteOne({ username: 'admin' });
        }
        
        // 새 admin 계정 생성
        const adminUser = new User({
            username: 'admin',
            password: 'admin123',
            role: 'admin'
        });
        
        await adminUser.save();
        console.log('Admin user created successfully');
        console.log('Username: admin');
        console.log('Password: admin123');
        
        // 생성된 계정 확인
        const createdUser = await User.findOne({ username: 'admin' });
        console.log('Created user:', {
            username: createdUser.username,
            role: createdUser.role,
            _id: createdUser._id
        });
        
        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

createAdmin();