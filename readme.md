# TODO
- index.html needs to be updated to show floating point registers and possibly rendering floating point values in memory table.
- assembler.js needs pseudoinstructions like mv or li implmented.
- Binary machine code generation needs to be added, although this is independent of everything else and not technically required for proper function. Imagine a "download machine code" button or something with a popup modal of formatting options.
- Need to finish writing the testprog.asm that is responsible for self-verification of instructions behaving as expected (not a perfectly rigorous test... but gives some confidence at least).
- RV32IM is theoretically implemented, but again is untested fully. A and F extensions need to be added.