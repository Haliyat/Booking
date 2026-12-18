'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Bookings', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      customerId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' },
        onDelete: 'RESTRICT',
      },
      providerId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' },
        onDelete: 'RESTRICT',
      },
      serviceId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Services', key: 'id' },
        onDelete: 'RESTRICT',
      },
      startAt: { type: Sequelize.DATE, allowNull: false },
      endAt: { type: Sequelize.DATE, allowNull: false },
      status: {
        type: Sequelize.ENUM('pending', 'confirmed', 'cancelled', 'completed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('Bookings', ['providerId', 'startAt']);
    await queryInterface.addIndex('Bookings', ['customerId']);

    // Database-level safety net against double booking (works even if app code has a bug).
    await queryInterface.sequelize.query('CREATE EXTENSION IF NOT EXISTS btree_gist;');
    await queryInterface.sequelize.query(`
      ALTER TABLE "Bookings"
      ADD CONSTRAINT bookings_no_overlap
      EXCLUDE USING gist (
        "providerId" WITH =,
        tstzrange("startAt", "endAt") WITH &&
      ) WHERE (status IN ('pending', 'confirmed'));
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Bookings');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_Bookings_status";');
  },
};
