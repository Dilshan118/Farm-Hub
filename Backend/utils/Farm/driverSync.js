const Student = require('../../models/Farm/Student/Users.js');
const Driver = require('../../models/Farm/driver.model.js');

/**
 * Sync driver data from Driver schema to Student schema
 * This ensures authentication data stays consistent
 */
async function syncDriverToStudent(driverCode, driverData) {
    try {
        const syncUpdates = {
            contact: driverData.phone,
            first_name: driverData.name.split(' ')[0] || 'Driver',
            last_name: driverData.name.split(' ').slice(1).join(' ') || 'Driver',
            isAccountVerified: true,
            isActive: driverData.status === 'ACTIVE'
        };

        await Student.updateOne(
            { driverCode: driverCode },
            { $set: syncUpdates }
        );

        console.log(`Synced driver ${driverCode} data to Student record`);
    } catch (error) {
        console.error(`Failed to sync driver ${driverCode} to Student record:`, error.message);
    }
}

/**
 * Ensure driver and student records are in sync
 * This is called after any driver data updates
 */
async function ensureDriverStudentSync(driverCode) {
    try {
        const driver = await Driver.findOne({ driverCode });
        const student = await Student.findOne({ driverCode });

        if (!driver || !student) {
            console.warn(`Driver or Student record missing for ${driverCode}`);
            return false;
        }

        // Check if sync is needed
        const needsSync =
            student.contact !== driver.phone ||
            student.first_name !== driver.name.split(' ')[0] ||
            student.last_name !== driver.name.split(' ').slice(1).join(' ') ||
            student.isActive !== (driver.status === 'ACTIVE');

        if (needsSync) {
            await syncDriverToStudent(driverCode, driver);
            return true;
        }

        return false;
    } catch (error) {
        console.error(`Failed to ensure sync for driver ${driverCode}:`, error.message);
        return false;
    }
}

/**
 * Create a complete driver with both Driver and Student records
 * This ensures proper data consistency from the start
 */
async function createCompleteDriver(driverData, authData) {
    try {
        // Create Driver record first
        const driver = new Driver(driverData);
        await driver.save();

        // Create Student record for authentication
        const studentData = {
            first_name: driverData.name.split(' ')[0] || 'Driver',
            last_name: driverData.name.split(' ').slice(1).join(' ') || 'Driver',
            email: authData.email,
            password: authData.password,
            contact: driverData.phone,
            role: 'driver',
            course: 'Driver Operations',
            isAccountVerified: true,
            isActive: driverData.status === 'ACTIVE',
            driverCode: driverData.driverCode
        };

        const student = new Student(studentData);
        await student.save();

        console.log(`Created complete driver ${driverData.driverCode} with both Driver and Student records`);
        return { driver, student };
    } catch (error) {
        console.error(`Failed to create complete driver ${driverData.driverCode}:`, error.message);
        throw error;
    }
}

module.exports = {
    syncDriverToStudent,
    ensureDriverStudentSync,
    createCompleteDriver
};
