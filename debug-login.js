const mongoose = require('mongoose');
const Driver = require('./Backend/models/Farm/driver.model');
const Student = require('./Backend/models/Farm/Student/Users');
require('dotenv').config({ path: './Backend/.env' });

const checkDriver = async () => {
    try {
        console.log('Connecting to DB...', process.env.MONGODB_URL ? 'URL Found' : 'URL Missing');
        await mongoose.connect(process.env.MONGODB_URL);
        console.log('Connected to MongoDB');

        const code = 'DR101';
        console.log(`Checking for driver code: ${code}`);

        // Normalize code for case-insensitive check
        const upperCode = code.toUpperCase();
        console.log(`Normalized code: ${upperCode}`);

        const driver = await Driver.findOne({ driverCode: upperCode }).select('+passwordHash');
        const student = await Student.findOne({ driverCode: upperCode });

        console.log('\n--- Driver Collection ---');
        if (driver) {
            console.log('Found Driver:', driver._id);
            console.log('Code:', driver.driverCode);
            console.log('Status:', driver.status);
            console.log('Has passwordHash?', !!driver.passwordHash);
            if (driver.passwordHash) console.log('Hash length:', driver.passwordHash.length);
        } else {
            console.log('Driver NOT found in Driver collection');
        }

        console.log('\n--- Student Collection ---');
        if (student) {
            console.log('Found Student:', student._id);
            console.log('Email:', student.email);
            console.log('Role:', student.role);
            console.log('Has password?', !!student.password);
            if (student.password) console.log('Hash length:', student.password.length);
        } else {
            console.log('Student NOT found in Student collection for this driverCode');
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
};

checkDriver();
