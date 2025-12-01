//RV32I

li rd, 12345 (pseudoinstruction lui + addi)
mv rd, rs1 (pseudoinstruction addi rd, rs1, 0)  
nop (pseudoinstruction addi x0, x0, 0)

lui rd, 12345

auipc rd, 12345

j label (pseudoinstruction jal x0, label)
jal label (pseudoinstruction jal x1, label)
jr rs1 (pseudoinstruction jalr x0, 0(rs1))
ret (pseudoinstruction jalr x0, 0(ra))

jal rd, label
jal rd, 123

jalr rd, (rs1)
jalr rd, 123(rs1)

beq rs1, rs2, label
beq rs1, rs2, 12345
bne
blt
bge
bltu
bgeu

lb rd, (rs1)
lb rd, 123(rs1)
lh
lw
lbu
lhu

sb rs2 (rs1)
sb rs2 123(rs1)
sh
sw

addi rd, rs1, 12345
slti
sltiu
xori
ori
andi
slli
srli
srai

add rd, rs1, rs2
sub
sll
slt
sltu
xor
srl
sra
or
and

fence pred, succ (no function in sim)
fence.tso (no function in sim)
ecall (no function in sim)
ebreak (no function in sim)

// RV32M

mul rd, rs1, rs2
mulh
mulhsu
mulhu
div
divu
rem
remu

// RV32A

lr.w rd, 123(rs1) (pseudoinstruction)
lr.w rd, (rs1)

sc.w rd, rs2, 123(rs1) (pseudoinstruction)
sc.w rd, rs2, (rs1)

amoswap.w rd, rs2 (rs1)
amoadd.w
amoxor.w
amoand.w
amoor.w
amomin.w
amomax.w
amominu.w
amomaxu.w

// RV32F
flw rd, (rs1)
flw rd, 123(rs1)

fsw rs2, (rs1)
fsw rs2, 123(rs1)

fmadd.s rd, rs1, rs2, rs3 (implied dyn)
fmadd.s rd, rs1, rs2, rs3, rm
fmsub.s
fnmsub.s
fnmadd.s

fadd.s rd, rs1, rs2 (implied dyn)
fadd.s rd, rs1, rs2, rm
fsub.s
fmul.s
fdiv.s

fsqrt.s rd, rs1 (implied dyn)
fsqrt.s rd, rs1, rm

fsgnj.s rd, rs1, rs2
fsgnjn.s
fsgnjx.s

fmin.s rd, rs1, rs2
fmax.s

fcvt.w.s rd, rs1 (implied dyn)
fcvt.w.s rd, rs1, rm
fcvt.wu.s
fcvt.s.w
fcvt.s.wu

fmv.x.w rd, rs1 
fmv.w.x

feq.s rd, rs1, rs2
flt.s
fle.s

fclass.s rd, rs1
