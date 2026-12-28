// Photos whose place was unknown came back from a copy at 0,0, in the ocean: a pin on the globe that no one was at.
// Their place is unknown again. No real photo is lost: a camera with no signal writes exactly 0,0 too.

export async function up({ queryInterface }) {
  await queryInterface.sequelize.query(
    'UPDATE "photos" SET "latitude" = NULL, "longitude" = NULL WHERE "latitude" = 0 AND "longitude" = 0',
  );
}

// Nothing to put back: 0,0 was never a place.
export async function down() {}
