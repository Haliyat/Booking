'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Availabilities', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      providerId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' },
        onDelete: 'CASCADE',
      },
      dayOfWeek: { type: Sequelize.INTEGER, allowNull: false }, // 0 = Sunday ... 6 = Saturday
      startTime: { type: Sequelize.TIME, allowNull: false },
      endTime: { type: Sequelize.TIME, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('Availabilities', ['providerId', 'dayOfWeek']);
    await queryInterface.sequelize.query(
      'ALTER TABLE "Availabilities" ADD CONSTRAINT availability_day_range CHECK ("dayOfWeek" BETWEEN 0 AND 6);'
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "Availabilities" ADD CONSTRAINT availability_time_order CHECK ("startTime" < "endTime");'
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Availabilities');
  },
};
