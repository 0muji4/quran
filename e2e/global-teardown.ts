async function globalTeardown() {
  console.log('\n✅ E2E tests completed\n');

  // The stack stays up for fast re-runs and inspection; CI removes it with
  // `docker compose down -v`.
}

export default globalTeardown;
