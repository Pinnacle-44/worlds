# Worlds

Three rendered three.js environments and a static snapshot of the Pinnacle-44 website. Built October–November 2026.

## Contents

- `tower/` — Tower. A three.js environment. Includes a test suite (`test_tower_world.mjs`) and a mutation-test run (`outputs/`): the suite was executed against deliberately altered copies of the environment to verify that it detects the faults it is designed to detect.
- `mint-hall/` — Mint Hall. A second environment built on the same place-core as the Tower.
- `observatory/` — Observatory. A third environment on the same core.
- `fund-site/` — Static snapshot of the Pinnacle-44 website: eight pages and their source. The site was built on November 14–15, 2026, and has not been updated since. It is published as built.

Each environment vendors its own copy of three.js 0.186.1 (`vendor/`); each snapshot is self-contained.
