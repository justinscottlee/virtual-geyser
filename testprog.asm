# lui, addi, xor, bne must be verified to function manually

# If these comments accurately describe the output of the program, it is reasonably assured lui, addi, and xor function properly.
MANUAL_CHECK:
    lui x1 0xFFFFF      # x1 = 0xFFFFF000
    addi x1 x1 0x123    # x1 = 0xFFFFF123
    lui x1 0x00000      # x1 = 0x00000000
    lui x1 0x12345      # x1 = 0x12345000

    addi x1 x1 0x678    # x1 = 0x12345678
    addi x1 x1 -1       # x1 = 0x12345677
    addi x1 x1 1        # x1 = 0x12345678
    addi x1 x1 0        # x1 = 0x12345678
    addi x1 x1 0xFFF    # x1 = 0x12345677
    addi x1 x1 0x7FF    # x1 = 0x12345E76

    lui x1 0xAAAAA      # x1 = 0xAAAAA000
    addi x1 x1 0x0AA    # x1 = 0xAAAAA0AA
    addi x2 x0 0x0AA    # x2 = 0x000000AA
    xor x3 x1 x2        # x3 = 0xAAAAA000
    lui x2 0x55555      # x2 = 0x55555000
    addi x2 x2 0x555    # x2 = 0x55555555
    xor x3 x1 x2        # x3 = 0xFFFFF5FF
    xor x3 x3 x3        # x3 = 0x00000000

    addi x1 x0 12       # x1 = 0x0000000C
    addi x2 x0 0        # x2 = 0x00000000
    bne x0 x1 branch1   # BRANCH_TAKEN
    addi x31 x0 0xFFF   # SKIPPED
branch1:
    bne x2 x0 branch2   # BRANCH_NOT_TAKEN
    bne x0 x1 branch3   # BRANCH_TAKEN
branch2:
    addi x31 x0 0xFFF   # SKIPPED
branch3:

    bne x0 x1 8         # BRANCH_TAKEN
    addi x31 x0 0xFFF   # SKIPPED
    bne x2 x0 8         # BRANCH_NOT_TAKEN
    bne x0 x1 8         # BRANCH_TAKEN
    addi x31 x0 0xFFF   # SKIPPED

    addi x1 x0 0        # x1 = 0x00000000
    addi x2 x0 0        # x2 = 0x00000000
    addi x3 x0 0        # x3 = 0x00000000

AUTOMATIC_CHECK:
    addi x31 x0 0       # x31 = 0x00000000
    
    ########
    # SLTI #
    ########
    addi x1 x0 -1       # x1 = -1
    slti x2 x1 0        # x2 = (x1 < 0)
    addi x3 x0 1        # x3 = 1
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    addi x1 x0 5        # x1 = 5
    slti x2 x1 5        # x2 = (x1 < 5)
    addi x3 x0 0        # x3 = 0
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    lui x1 0x80000      # x1 = 0x80000000 (most-negative)
    slti x2 x1 -1       # x2 = (x1 < -1)
    addi x3 x0 1        # x3 = 1
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    #########
    # SLTIU #
    #########
    addi x1 x0 0        # x1 = 0
    sltiu x2 x1 1       # x2 = (x1 < 1)
    addi x3 x0 1        # x3 = 1
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    addi x1 x0 -1       # x1 = -1
    sltiu x2 x1 0       # x2 = (x1 < 0)
    addi x3 x0 0        # x3 = 0
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    addi x1 x0 -1       # x1 = -1
    sltiu x2 x1 0x7FF   # x2 = (x1 < 0x000007FF)
    addi x3 x0 0        # x3 = 0
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    addi x1 x0 -2       # x1 = 0xFFFFFFFE
    sltiu x2 x1 -1      # x2 = (x1 < 0xFFFFFFFF)
    addi x3 x0 1        # x3 = 1
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    ########
    # XORI #
    ########
    lui x1 0x0F0F1      # x1 = 0x0F0F1000
    addi x1 x1 -241     # x1 = 0x0F0F0F0F
    xori x2 x1 0x0F0    # x2 = 0x0F0F0FFF
    lui x3 0x0F0F1      # x3 = 0x0F0F1000
    addi x3 x3 -1       # x3 = 0x0F0F0FFF
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    lui x1 0x12345      # x1 = 0x12345000
    addi x1 x1 0x678    # x1 = 0x12345678
    xori x2 x1 -1       # x2 = 0xEDCBA987
    lui x3 0xEDCBA      # x3 = 0xEDCBA000
    addi x3 x3 0x7FF    # x3 = 0xEDCBA7FF
    addi x3 x3 1        # x3 = 0xEDCBA800
    addi x3 x3 0x187    # x3 = 0xEDCBA987
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    #######
    # ORI #
    #######
    lui x1 0x12345      # x1 = 0x12345000
    ori x2 x1 0x678     # x2 = (x1 | 0x678)
    lui x3 0x12345      # x3 = 0x12345000
    addi x3 x3 0x678    # x3 = 0x12345678
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    lui x1 0x12345      # x1 = 0x12345000
    addi x1 x1 0x678    # x1 = 0x12345678
    ori x2 x1 -1        # x2 = (x1 | 0xFFFFFFFF)
    addi x3 x0 -1       # x3 = 0xFFFFFFFF
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    lui x1 0x12345      # x1 = 0x12345
    ori x2 x1 0         # x2 = x1 | 0x0
    addi x3 x1 0        # x3 = x1
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    ########
    # ANDI #
    ########
    lui x1 0xFFFFF      # x1 = 0xFFFFF000
    addi x1 x1 0x5FF    # x1 = 0xFFFFF5FF
    andi x2 x1 0x0FF    # x2 = (x1 & 0xFF)
    addi x3 x0 0x0FF    # x3 = 0xFF
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    lui x1 0x12345      # x1 = 0x12345000
    addi x1 x1 0x678    # x1 = 0x12345678
    andi x2 x1 0xF00    # x2 = (x1 & 0xFFFFFF00)
    lui x3 0x12345      # x3 = 0x12345000
    addi x3 x3 0x600    # x3 = 0x12345600
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    ######################
    # SLLI / SRLI / SRAI #
    ######################
    addi x1 x0 1        # x1 = 1
    slli x2 x1 31       # x2 = (x1 << 31)
    lui x3 0x80000      # x3 = 0x80000000
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    lui x1 0x80000      # x1 = 0x80000000
    srli x2 x1 2        # x2 = (x1 >>> 2)
    lui x3 0x20000      # x3 = 0x20000000
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL
    
    lui x1 0x80000      # x1 = 0x80000000
    srai x2 x1 2        # x2 = (x1 >> 2)
    lui x3 0xE0000      # x3 = 0xE0000000
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    addi x1 x0 -1       # x1 = 0xFFFFFFFF
    srli x2 x1 1        # x2 = (x1 >>> 1)
    lui x3 0x80000      # x3 = 0x80000000
    addi x3 x3 -1       # x3 = 0x7FFFFFFF
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    addi x1 x0 -1       # x1 = 0xFFFFFFFF
    srai x2 x1 1        # x2 = (x1 >> 1)
    addi x3 x0 -1       # x3 = 0xFFFFFFFF
    xor x4 x2 x3        # x4 = x2 ^ x3
    bne x4 x0 FAIL

    ########
    # PASS #
    ########
    addi x1 x0 1
    bne x1 x0 PASS

FAIL:
    addi x31 x0 0xFFF
PASS:
    addi x1 x0 0
    addi x2 x0 0
    addi x3 x0 0
    addi x4 x0 0
    addi x5 x0 0
    addi x6 x0 0
    addi x7 x0 0
    addi x8 x0 0
    addi x9 x0 0
    addi x10 x0 0
    addi x11 x0 0
    addi x12 x0 0
    addi x13 x0 0
    addi x14 x0 0
    addi x15 x0 0
    addi x16 x0 0
    addi x17 x0 0
    addi x18 x0 0
    addi x19 x0 0
    addi x20 x0 0
    addi x21 x0 0
    addi x22 x0 0
    addi x23 x0 0
    addi x24 x0 0
    addi x25 x0 0
    addi x26 x0 0
    addi x27 x0 0
    addi x28 x0 0
    addi x29 x0 0
    addi x30 x0 0