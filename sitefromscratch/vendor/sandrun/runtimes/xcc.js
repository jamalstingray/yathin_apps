var P=`F strnlen 0
F getcwd 0
F stpcpy 0
F mkdir 0
F fprintf 0
D __cwd 1048852
F __assert_fail 0
F stpncpy 0
F finite 0
F stat 0
F _parse_sign 0
F time 0
F __repl_check_ptr 0
F _canonicalize_path 0
F __errno_location 0
F isascii 0
F rmdir 0
F fileno 0
F _add_opened_file 0
F tan 0
F fgets 0
D __on_exit_chain 1049452
F __repl_flush 0
F scanf 0
F vfprintf 0
F lstat 0
F isgraph 0
F memmove 0
F vprintf 0
F strtok_r 0
F fseek 0
F remove 0
F snprintf 0
F __repl_check_index 0
F chdir 0
F cosh 0
F __isinf 0
F fputc 0
F copysign 0
F __repl_show 0
F strncpy 0
F isupper 0
F getchar 0
F rename 0
F mkstemp 0
F atan 0
F dirname 0
F strcspn 0
F sbrk 0
F atan2 0
F scalbn 0
D stdout 1049544
F getenv 0
F acosh 0
F _strtoull_sub 0
F __popcount 0
F strchr 0
F _detect_open_flag 0
F fgetc 0
F log2 0
F asinh 0
F fflush 0
F basename 0
F fopen 0
F floor 0
F vfscanf 0
F read 0
D __max_preopen_fd 1050328
F emscripten_stack_get_base 0
F _remove_opened_file 0
F fputs 0
F sin 0
F close 0
F strncat 0
F strtoull 0
F isalpha 0
F abs 0
F _fread 27
F memchr 0
F vsprintf 0
F isdigit 0
F _search_preopen 0
F write 0
F acos 0
F fscanf 0
F _canonicalize_path_cwd 0
F strcat 0
F __repl_init 0
F labs 0
F strncmp 0
F strtol 0
F exp 0
F isprint 0
F fclose 0
F malloc 0
F fmemopen 0
F strncasecmp 0
F atanh 0
F strtoul 0
F qsort 0
F asin 0
F realloc 0
F emscripten_notify_memory_growth 0
F sscanf 0
F strtoll 0
F log10 0
F strcasecmp 0
F strtod 0
F brk 0
F isxdigit 0
F mkstemps 0
F strlen 0
F strtok 0
F vsnprintf 0
F fmod 0
F memcmp 0
F _fmemopen2 0
F log 0
F putchar 0
F toupper 0
F ungetc 0
F clock_gettime 0
F strtold 0
F cos 0
F getline 0
F vsscanf 0
F islower 0
F srand48 0
F lrand48 0
F atoi 0
F atof 0
F fabsf 0
F perror 0
F strdup 0
F unlink 0
F _emscripten_stack_restore 0
F memccpy 0
F clearerr 0
F modf 0
F sinh 0
F puts 0
F atexit 0
F strspn 0
F getrandom 0
F __fpclassify 0
F sqrt 0
F __cxa_atexit 0
F tmpfile 0
F lseek 0
F ftell 0
D environ 1050860
F atol 0
F emscripten_stack_get_current 0
D stdin 1050028
F feof 0
F llabs 0
F emscripten_stack_get_end 0
F pow 0
F exit 0
F strstr 0
F __isnan 0
F _flush_opened_files 0
F iscntrl 0
F _set_stat 0
F strcmp 0
F _fwrite 25
F rand 0
F nrand48 0
F bsearch 0
F round 0
F fabs 0
D stderr 1050224
F strtof 0
D __dso_handle 1050832
F free 0
F frexp 0
F fdopen 0
F strcpy 0
F strndup 0
F srand 0
F memset 0
F fstat 0
F printf 0
F atoll 0
F ldexp 0
F calloc 0
F strerror 0
D __fileman 1049440
F strerror_r 0
F fwrite 0
F _fseek 23
F __popcountll 0
F __wasm_call_ctors 0
F _fflush 24
F ispunct 0
F tolower 0
F __signbit 0
F isalnum 0
F tanh 0
F _normalize_radian 0
F isspace 0
F sprintf 0
F strcoll 0
F strrchr 0
F ceil 0
F drand48 0
F erand48 0
F open 0
F strpbrk 0
F memcpy 0
F open_memstream 0
F fabsl 0
F fread 0
DATA_END 1051680
TABLE_END 30
`;var C={"alloca.h":`#pragma once

#if defined(__GNUC__) && !defined(__XCC)

#include_next <alloca.h>

#else

#include <stddef.h>  // size_t

void *alloca(size_t size);

#endif
`,"ar.h":`#pragma once

#define ARMAG   "!<arch>\\n"
#define SARMAG  (8)

#define ARFMAG  "\`\\n"

struct ar_hdr {
  char ar_name[16];
  char ar_date[12];
  char ar_uid[6], ar_gid[6];
  char ar_mode[8];
  char ar_size[10];
  char ar_fmag[2];
};
`,"assert.h":`#pragma once

#if defined(NDEBUG)
#define assert(x)  ((void)0)

#elif defined(__APPLE__)

void __assert_rtn(const char*, const char*, int, const char*); // __dead2 __cold __disable_tail_calls;
#define assert(x)  ((x) ? ((void)0) : __assert_rtn(__FUNCTION__, __FILE__, __LINE__, #x))

#else

extern void __assert_fail(const char *assertion, const char *fn, int lineno, const char *func);
#define assert(x)  ((x) ? ((void)0) : __assert_fail(#x, __FILE__, __LINE__, __FUNCTION__))

#endif
`,"ctype.h":`#pragma once

int isdigit(int c);
int isxdigit(int c);
int isalpha(int c);
int isalnum(int c);
int isspace(int c);
int isupper(int c);
int islower(int c);
int isascii(int c);
int isprint(int c);
int isgraph(int c);
int iscntrl(int c);
int ispunct(int c);

int tolower(int c);
int toupper(int c);
`,"elf.h":`// Format of an ELF executable file
#ifndef __ELF_H__
#define __ELF_H__

#include <stdint.h>

typedef unsigned char uchar;
typedef unsigned short ushort;
typedef unsigned int uint;
typedef unsigned int uint32;
typedef unsigned long uint64;

typedef uintptr_t uintp;

#define ELFMAG0  (0x7f)
#define ELFMAG1  ('E')
#define ELFMAG2  ('L')
#define ELFMAG3  ('F')

// File header
struct elfhdr {
  uchar e_ident[16];
  ushort e_type;
  ushort e_machine;
  uint e_version;
  uintp e_entry;
  uintp e_phoff;
  uintp e_shoff;
  uint e_flags;
  ushort e_ehsize;
  ushort e_phentsize;
  ushort e_phnum;
  ushort e_shentsize;
  ushort e_shnum;
  ushort e_shstrndx;
};

// Program section header
struct proghdr {
  uint32 p_type;
  uint32 p_flags;
  uint64 p_offset;
  uint64 p_vaddr;
  uint64 p_paddr;
  uint64 p_filesz;
  uint64 p_memsz;
  uint64 p_align;
};

#define ELFCLASS32  (1)
#define ELFCLASS64  (2)

#define ELFDATA2LSB  (1)
// Version
#define EV_CURRENT  (1)

#define ELFOSABI_SYSV  (0)

// Machine
#define EM_386     (3)   // Intel 80386
#define EM_X86_64  (62)  // AMD x86-64 architecture
#define EM_AARCH64 (183) // ARM AARCH64
#define EM_RISCV   (243) // RISC-V

#define ET_REL   (1)  // Relocatable file
#define ET_EXEC  (2)  // Executable file

// Flags
// RISC-V
#define EF_RISCV_RVC               (0x01)
#define EF_RISCV_FLOAT_ABI_SOFT    (0x00)
#define EF_RISCV_FLOAT_ABI_SINGLE  (0x02)
#define EF_RISCV_FLOAT_ABI_DOUBLE  (0x04)
#define EF_RISCV_FLOAT_ABI_QUAD    (0x06)
#define EF_RISCV_RVE               (0x08)
#define EF_RISCV_TSO               (0x10)

// Values for Proghdr type
#define PT_NULL     (0)
#define PT_LOAD     (1)
#define PT_DYNAMIC  (2)
#define PT_INTERP   (3)
#define PT_NOTE     (4)
#define PT_SHLIB    (5)
#define PT_PHDR     (6)
#define PT_TLS      (7)
#define PT_NUM      (8)
#define PT_LOOS     (0x60000000)
#define PT_GNU_EH_FRAME  (0x6474e550)
#define PT_GNU_STACK     (0x6474e551)
#define PT_GNU_RELRO     (0x6474e552)
#define PT_GNU_PROPERTY  (0x6474e553)
#define PT_GNU_SFRAME    (0x6474e554)


// Flag bits for Proghdr flags
#define PF_X  (1 << 0)
#define PF_W  (1 << 1)
#define PF_R  (1 << 2)

typedef struct elfhdr Elf64_Ehdr;
typedef struct proghdr Elf64_Phdr;

typedef uint16_t Elf64_Half;
typedef uint32_t Elf64_Word;
typedef uint64_t Elf64_Xword;
typedef int64_t Elf64_Sxword;
typedef uint64_t Elf64_Addr;
typedef uint64_t Elf64_Off;
typedef uint16_t Elf64_Section;

#define SHT_NULL          (0)
#define SHT_PROGBITS      (1)
#define SHT_SYMTAB        (2)
#define SHT_STRTAB        (3)
#define SHT_RELA          (4)
#define SHT_NOBITS        (8)
#define SHT_INIT_ARRAY    (14)
#define SHT_FINI_ARRAY    (15)
#define SHT_PREINIT_ARRAY (16)
#define SHT_LOPROC        (0x70000000)
#define SHT_HIPROC        (0x7fffffff)
#define SHT_LOUSER        (0x80000000)

#define SHT_RISCV_ATTRIBUTES  (SHT_LOPROC + 3)

#define SHF_WRITE         (1 << 0)        /* Writable */
#define SHF_ALLOC         (1 << 1)        /* Occupies memory during execution */
#define SHF_EXECINSTR     (1 << 2)        /* Executable */
#define SHF_INFO_LINK     (1 << 6)        /* \`sh_info' contains SHT index */

#define SHN_UNDEF         (0)
#define SHN_LORESERVE     (0xff00)
#define SHN_COMMON        (0xfff2)

typedef struct {
  Elf64_Word    sh_name;                /* Section name (string tbl index) */
  Elf64_Word    sh_type;                /* Section type */
  Elf64_Xword   sh_flags;               /* Section flags */
  Elf64_Addr    sh_addr;                /* Section virtual addr at execution */
  Elf64_Off     sh_offset;              /* Section file offset */
  Elf64_Xword   sh_size;                /* Section size in bytes */
  Elf64_Word    sh_link;                /* Link to another section */
  Elf64_Word    sh_info;                /* Additional section information */
  Elf64_Xword   sh_addralign;           /* Section alignment */
  Elf64_Xword   sh_entsize;             /* Entry size if section holds table */
} Elf64_Shdr;

#define STB_LOCAL   (0)
#define STB_GLOBAL  (1)
#define STB_WEAK    (2)

#define STT_NOTYPE   (0)
#define STT_OBJECT   (1)
#define STT_FUNC     (2)
#define STT_SECTION  (3)

#define ELF64_ST_BIND(info)          ((info) >> 4)
#define ELF64_ST_TYPE(info)          ((info) & 0xf)
#define ELF64_ST_INFO(bind, type)    (((bind)<<4)+((type)&0xf))

typedef struct {
  Elf64_Word      st_name;
  unsigned char   st_info;
  unsigned char   st_other;
  Elf64_Section   st_shndx;
  Elf64_Addr      st_value;
  Elf64_Xword     st_size;
} Elf64_Sym;

#define R_X86_64_64     (1)        /* Direct 64 bit  */
#define R_X86_64_PC32   (2)        /* PC relative 32 bit signed */
#define R_X86_64_PLT32  (4)        /* 32 bit PLT address */
#define R_X86_64_GOTPCREL (9)      /* 32 bit GOT relative offset */

#define R_AARCH64_ABS64                257
#define R_AARCH64_ADR_PREL_PG_HI21     275  /* Page(S+A)-Page(P) */
#define R_AARCH64_ADR_PREL_PG_HI21_NC  276
#define R_AARCH64_ADD_ABS_LO12_NC      277  /* S+A */
#define R_AARCH64_CALL26               283  /* S+A-P: Set a CALL immediate field to bits [27:2] of X; check that -2^27 <= X < 2^27 */
#define R_AARCH64_ADR_GOT_PAGE         311
#define R_AARCH64_LD64_GOT_LO12_NC     312

#define R_RISCV_64            (2)
#define R_RISCV_BRANCH        (16)
#define R_RISCV_JAL           (17)
#define R_RISCV_CALL          (18)
#define R_RISCV_PCREL_HI20    (23)
#define R_RISCV_PCREL_LO12_I  (24)
#define R_RISCV_PCREL_LO12_S  (25)
#define R_RISCV_HI20          (26)
#define R_RISCV_LO12_I        (27)
#define R_RISCV_LO12_S        (28)
#define R_RISCV_RVC_BRANCH    (44)
#define R_RISCV_RVC_JUMP      (45)
#define R_RISCV_RELAX         (51)

#define ELF64_R_SYM(info)            ((info) >> 32)
#define ELF64_R_TYPE(info)           ((Elf64_Word)(info))
#define ELF64_R_INFO(sym,type)       ((((Elf64_Xword) (sym)) << 32) + (type))

typedef struct {
  Elf64_Addr      r_offset;
  Elf64_Xword     r_info;
  Elf64_Sxword    r_addend;
} Elf64_Rela;

#endif
`,"errno.h":`#pragma once

#if defined(__riscv)
extern int errno;

#elif defined(__APPLE__)
extern int * __error(void);
#define errno (*__error())

#else
extern int *__errno_location(void) /*__THROW __attribute__((__const__))*/;
#define errno (*__errno_location())
#endif

#define EPERM            1      /* Operation not permitted */
#define ENOENT           2      /* No such file or directory */
#define ESRCH            3      /* No such process */
#define EINTR            4      /* Interrupted system call */
#define EIO              5      /* I/O error */
#define ENXIO            6      /* No such device or address */
#define E2BIG            7      /* Argument list too long */
#define ENOEXEC          8      /* Exec format error */
#define EBADF            9      /* Bad file number */
#define ECHILD          10      /* No child processes */
#define EAGAIN          11      /* Try again */
#define ENOMEM          12      /* Out of memory */
#define EACCES          13      /* Permission denied */
#define EFAULT          14      /* Bad address */
#define ENOTBLK         15      /* Block device required */
#define EBUSY           16      /* Device or resource busy */
#define EEXIST          17      /* File exists */
#define EXDEV           18      /* Cross-device link */
#define ENODEV          19      /* No such device */
#define ENOTDIR         20      /* Not a directory */
#define EISDIR          21      /* Is a directory */
#define EINVAL          22      /* Invalid argument */
#define ENFILE          23      /* File table overflow */
#define EMFILE          24      /* Too many open files */
#define ENOTTY          25      /* Not a typewriter */
#define ETXTBSY         26      /* Text file busy */
#define EFBIG           27      /* File too large */
#define ENOSPC          28      /* No space left on device */
#define ESPIPE          29      /* Illegal seek */
#define EROFS           30      /* Read-only file system */
#define EMLINK          31      /* Too many links */
#define EPIPE           32      /* Broken pipe */
#define EDOM            33      /* Math argument out of domain of func */
#define ERANGE          34      /* Math result not representable */
`,"fcntl.h":`#pragma once

#define O_RDONLY  (00)
#define O_WRONLY  (01)
#define O_RDWR    (02)
#define O_ACCMODE (03)
#define O_CREAT   (0100)
#define O_EXCL    (0200)
#define O_TRUNC   (01000)
#define O_APPEND  (02000)

#define S_IRUSR         (0400)
#define S_IWUSR         (0200)
#define S_IXUSR         (0100)
#define S_IRGRP         (0040)
#define S_IWGRP         (0020)
#define S_IXGRP         (0010)
#define S_IROTH         (0004)
#define S_IWOTH         (0002)
#define S_IXOTH         (0001)

#ifdef __APPLE__
#define AT_FDCWD  -2
#else
#define AT_FDCWD  -100
#endif

#define AT_SYMLINK_NOFOLLOW  0x100
#define AT_SYMLINK_FOLLOW    0x400

/* Flag for faccessat(2). */
#define AT_EACCESS           0x200

/* Flag for unlinkat(2). */
#if defined(__AT_REMOVEDIR)
#define AT_REMOVEDIR         __AT_REMOVEDIR
#elif defined(__APPLE__)
#define AT_REMOVEDIR         0x080
#else
#define AT_REMOVEDIR         0x200
#endif

int open(const char *fn, int flag, ...);
int openat(int dirfd, const char *fn, int flag, ...);
`,"float.h":`#pragma once

#define FLT_RADIX       (2)

#define DBL_MANT_DIG    (53)
#define DBL_DIG         (15)
#define DBL_MIN_EXP     (-1021)
#define DBL_MAX_EXP     (1024)
#define DBL_MIN_10_EXP  (-307)
#define DBL_MAX_10_EXP  (308)
#define DBL_MIN         (2.2250738585072014e-308)
#define DBL_MAX         (0x1.fffffffffffffp+1023)  // (1.7976931348623158e+308)
#define DBL_EPSILON     (2.220446049250313e-16)

#define FLT_MANT_DIG    (24)
#define FLT_DIG         (6)
#define FLT_MIN_EXP     (-125)
#define FLT_MAX_EXP     (128)
#define FLT_MIN_10_EXP  (-37)
#define FLT_MAX_10_EXP  (38)
#define FLT_MIN         (1.1754943508222875e-38f)
#define FLT_MAX         (0x1.fffffep+127f)  // (3.4028234663852885e+38f)
#define FLT_EPSILON     (1.1920928955078125e-07f)

#define FLT_ROUNDS  (1)  // TODO
`,"inttypes.h":`#pragma once

#include <stdint.h>  // inttypes.h includes stdint.h.

#define PRId32   "d"
#define PRIu32   "u"
#define PRIo32   "o"
#define PRIx32   "x"

#define PRIdPTR  "ld"
#define PRIuPTR  "lu"
#define PRIoPTR  "lo"
#define PRIxPTR  "lx"

#define PRIdMAX  "lld"
#define PRIuMAX  "llu"
#define PRIoMAX  "llo"
#define PRIxMAX  "llx"

#if defined(__ILP32__)

#define PRId64   "lld"
#define PRIu64   "llu"
#define PRIo64   "llo"
#define PRIx64   "llx"

#elif defined(__LP64__)

#define PRId64   "ld"
#define PRIu64   "lu"
#define PRIo64   "lo"
#define PRIx64   "lx"

#else
// ?
#endif

#define PRId8    PRId32
#define PRIu8    PRIu32
#define PRIo8    PRIo32
#define PRIx8    PRIx32

#define PRId16   PRId32
#define PRIu16   PRIu32
#define PRIo16   PRIo32
#define PRIx16   PRIx32
`,"libgen.h":`#pragma once

char *dirname(char*);
char *basename(char*);
`,"limits.h":`#pragma once

#define CHAR_BIT   (8)  // Number of bits in one char

#define CHAR_MIN   (-128)  // -(2^7)
#define CHAR_MAX   (127)   //  (2^7)-1
#define UCHAR_MAX  (255)   // (2^8)-1

#define SHRT_MIN   (-32768)  // -(2^15)
#define SHRT_MAX   ( 32767)  //  (2^15)-1
#define USHRT_MAX  (65535)  // (2^16)-1

#define INT_MIN    (-2147483648)  // -(2^31)
#define INT_MAX    ( 2147483647)  //  (2^31)-1
#define UINT_MAX   (4294967295)  // (2^32)-1

#if defined(__ILP32__)

#define LONG_MIN   (-2147483648)  // -(2^31)
#define LONG_MAX   ( 2147483647)  //  (2^31)-1
#define ULONG_MAX  (4294967295)  // (2^32)-1

#define LLONG_MIN  (-9223372036854775808LL)  // -(2^63)
#define LLONG_MAX  ( 9223372036854775807LL)  //  (2^63)-1
#define ULLONG_MAX (18446744073709551615ULL)  // (2^64)-1

#elif defined(__LP64__)

#define LONG_MIN   (-9223372036854775808L)  // -(2^63)
#define LONG_MAX   ( 9223372036854775807L)  //  (2^63)-1
#define ULONG_MAX  (18446744073709551615UL)  // (2^64)-1

#define LLONG_MIN  (-9223372036854775808LL)  // -(2^63)
#define LLONG_MAX  ( 9223372036854775807LL)  //  (2^63)-1
#define ULLONG_MAX (18446744073709551615ULL)  // (2^64)-1

#endif

#define PATH_MAX  (512)
`,"mach/machine.h":`#pragma once

#define CPU_TYPE_ARM         ((cpu_type_t)12)
#define CPU_TYPE_X86         ((cpu_type_t)7)

#define CPU_ARCH_MASK        0xff000000
#define CPU_ARCH_ABI64       0x01000000

#define CPU_TYPE_X86_64      (CPU_TYPE_X86 | CPU_ARCH_ABI64)

#define CPU_SUBTYPE_X86_ALL  ((cpu_subtype_t)3)

#define CPU_TYPE_ARM64       (CPU_TYPE_ARM | CPU_ARCH_ABI64)

#define CPU_SUBTYPE_ARM_ALL  ((cpu_subtype_t)0)

typedef int integer_t;
typedef integer_t cpu_type_t;
typedef integer_t cpu_subtype_t;
`,"mach-o/arm64/reloc.h":`#pragma once

// MachoArm64RelocationType
#define ARM64_RELOC_UNSIGNED            0
#define ARM64_RELOC_BRANCH26            2
#define ARM64_RELOC_PAGE21              3
#define ARM64_RELOC_PAGEOFF12           4
#define ARM64_RELOC_GOT_LOAD_PAGE21     5
#define ARM64_RELOC_GOT_LOAD_PAGEOFF12  6
#define ARM64_RELOC_ADDEND              10
`,"mach-o/loader.h":`#pragma once

#include <stdint.h>

struct mach_header_64 {
  uint32_t magic;
  int32_t cputype;
  int32_t cpusubtype;
  uint32_t filetype;
  uint32_t ncmds;
  uint32_t sizeofcmds;
  uint32_t flags;
  uint32_t reserved;
};

#define MH_MAGIC_64 0xfeedfacf

#define MH_OBJECT 0x1
#define MH_EXECUTE 0x2

#define MH_SUBSECTIONS_VIA_SYMBOLS 0x2000

struct load_command {
  uint32_t cmd;
  uint32_t cmdsize;
};

#define LC_SYMTAB 0x2
#define	LC_DYSYMTAB 0xb
#define LC_SEGMENT_64 0x19
#define LC_BUILD_VERSION 0x32

struct symtab_command {
  uint32_t cmd;
  uint32_t cmdsize;
  uint32_t symoff;
  uint32_t nsyms;
  uint32_t stroff;
  uint32_t strsize;
};

struct dysymtab_command {
    uint32_t cmd;
    uint32_t cmdsize;
    uint32_t ilocalsym;
    uint32_t nlocalsym;
    uint32_t iextdefsym;
    uint32_t nextdefsym;
    uint32_t iundefsym;
    uint32_t nundefsym;
    uint32_t tocoff;
    uint32_t ntoc;
    uint32_t modtaboff;
    uint32_t nmodtab;
    uint32_t extrefsymoff;
    uint32_t nextrefsyms;
    uint32_t indirectsymoff;
    uint32_t nindirectsyms;
    uint32_t extreloff;
    uint32_t nextrel;
    uint32_t locreloff;
    uint32_t nlocrel;
};

struct segment_command_64 { /* for 64-bit architectures */
  uint32_t cmd;
  uint32_t cmdsize;
  char segname[16];
  uint64_t vmaddr;
  uint64_t vmsize;
  uint64_t fileoff;
  uint64_t filesize;
  int32_t maxprot;
  int32_t initprot;
  uint32_t nsects;
  uint32_t flags;
};

struct build_version_command {
  uint32_t cmd;
  uint32_t cmdsize;
  uint32_t platform;
  uint32_t minos;
  uint32_t sdk;
  uint32_t ntools;
};

#define PLATFORM_MACOS 1

struct section_64 { /* for 64-bit architectures */
  char sectname[16];
  char segname[16];
  uint64_t addr;
  uint64_t size;
  uint32_t offset;
  uint32_t align;
  uint32_t reloff;
  uint32_t nreloc;
  uint32_t flags;
  uint32_t reserved1;
  uint32_t reserved2;
  uint32_t reserved3;
};

#define S_REGULAR                0x0
#define S_ZEROFILL               0x1
#define S_CSTRING_LITERALS       0x2
#define S_MOD_INIT_FUNC_POINTERS 0x9

#define S_ATTR_PURE_INSTRUCTIONS 0x80000000
#define S_ATTR_SOME_INSTRUCTIONS 0x00000400
`,"mach-o/nlist.h":`#pragma once

#include <stdint.h>

#define N_STAB  0xe0
#define N_PEXT  0x10
#define N_TYPE  0x0e
#define N_EXT   0x01

#define N_UNDF  0x0
#define N_ABS   0x2
#define N_SECT  0xe
#define N_PBUD  0xc
#define N_INDR  0xa

#define N_WEAK_DEF  0x0080

struct nlist_64 {
  union {
    uint32_t n_strx;
  } n_un;
  uint8_t n_type;
  uint8_t n_sect;
  uint16_t n_desc;
  uint64_t n_value;
};

#define GET_COMM_ALIGN(n_desc) (((n_desc) >> 8) & 0x0f)
#define SET_COMM_ALIGN(n_desc, align) (n_desc) = (((n_desc) & 0xf0ff) | (((align) & 0x0f) << 8))
`,"mach-o/reloc.h":`#pragma once

#include <stdint.h>

struct relocation_info {
  int32_t r_address;
#ifndef __NO_BITFIELD
  uint32_t
    r_symbolnum : 24,
    r_pcrel     : 1,
    r_length    : 2,
    r_extern    : 1,
    r_type      : 4;
#else
  uint32_t r_pack;
#endif
};
#define R_ABS  0
`,"mach-o/x86_64/reloc.h":`#pragma once

enum reloc_type_x86_64 {
  X86_64_RELOC_UNSIGNED,
  X86_64_RELOC_SIGNED,
  X86_64_RELOC_BRANCH,
  X86_64_RELOC_GOT_LOAD,
  X86_64_RELOC_GOT,
  X86_64_RELOC_SUBTRACTOR,
  X86_64_RELOC_SIGNED_1,
  X86_64_RELOC_SIGNED_2,
  X86_64_RELOC_SIGNED_4,
};
`,"math.h":`#pragma once

#ifndef __NO_FLONUM
#define M_PI        (3.14159265358979323846)
#define M_PI_2      (1.57079632679489661923)
#define M_PI_4      (0.78539816339744830962)
#define M_1_PI      (1.0 / M_PI)
#define M_2_PI      (2.0 / M_PI)
#define M_2_SQRTPI  (1.128379167095513)
#define M_SQRT2     (1.414213562373095)
#define M_SQRT1_2   (0.707106781186548)
#define M_E         (2.718281828459045)
#define M_LOG2E     (1.442695040888963)
#define M_LOG10E    (0.434294481903252)
#define M_LN2       (0.693147180559945)
#define M_LN10      (2.302585092994046)
#define NAN         (__builtin_nan("0x7ff8000000000000"))
#define INFINITY    (1.0 / 0.0)
#define HUGE_VAL    INFINITY

#if defined(__riscv) || defined(__wasm)  // newlib environments.
#define FP_NAN        0
#define FP_INFINITE   1
#define FP_ZERO       2
#define FP_SUBNORMAL  3
#define FP_NORMAL     4
#else

#define FP_NAN        1
#define FP_INFINITE   2
#define FP_ZERO       3
#define FP_NORMAL     4
#define FP_SUBNORMAL  5
#endif

double sin(double);
double cos(double);
double tan(double);
double asin(double);
double acos(double);
double atan(double);
double atan2(double y, double x);
double sinh(double);
double cosh(double);
double tanh(double);
double asinh(double);
double acosh(double);
double atanh(double);
double sqrt(double);
double log(double x);
double log10(double x);
double log2(double x);
double exp(double x);
double pow(double base, double x);
double fabs(double);
double floor(double);
double ceil(double x);
double round(double x);
double modf(double x, double *pint);
double fmod(double x, double m);
double frexp(double x, int *p);
double ldexp(double x, int exp);
double scalbn(double x, int exp);

float fabsf(float);
long double fabsl(long double x);

int finite(double x);

static inline int signbit(double x) {
#if defined(__APPLE__) || defined(__riscv)
  extern int __signbitd(double);
  return __signbitd(x);
#else
  extern int __signbit(double x);
  return __signbit(x);
#endif
}

double copysign(double x, double f);

static inline int fpclassify(double x) {
#if defined(__APPLE__) || defined(__riscv)
  extern int __fpclassifyd(double);
  return __fpclassifyd(x);
#else
  extern int __fpclassify(double x);
  return __fpclassify(x);
#endif
}

static inline int isfinite(double x) {
#if defined(__APPLE__)
  extern int __isfinited(double);
  return __isfinited(x);
#elif defined(__riscv)
  int c = fpclassify(x);
  return c != FP_INFINITE && c != FP_NAN;
#else
  return finite(x);
#endif
}

static inline int isnan(double x) {
#if defined(__APPLE__)
  extern int __isnand(double);
  return __isnand(x);
#elif defined(__riscv) || defined(__wasm)
  return fpclassify(x) == FP_NAN;
#else
  extern int __isnan(double);
  return __isnan(x);
#endif
}

static inline int isinf(double x) {
#if defined(__APPLE__)
  extern int __isinfd(double);
  return __isinfd(x);
#elif defined(__riscv) || defined(__wasm)
  return fpclassify(x) == FP_INFINITE;
#else
  extern int __isinf(double);
  return __isinf(x);
#endif
}

#endif
`,"setjmp.h":`#pragma once

#include <stdint.h>  // uintptr_t

#if defined(__wasm)
typedef uintptr_t jmp_buf[2];  // 0=Stack pointer, 1=longjmp-result.

#elif defined(__aarch64__)
typedef uintptr_t jmp_buf[192 / 8];

#elif defined(__x86_64__)
typedef uintptr_t jmp_buf[200 / 8];  // GCC

#elif defined(__riscv)
typedef uintptr_t jmp_buf[208 / 8];
#endif

int setjmp(jmp_buf env);
_Noreturn void longjmp(jmp_buf env, int result);

#define _setjmp   setjmp
#define _longjmp  longjmp

#ifdef __wasm
#define setjmp(env)           __builtin_setjmp(env)
#define longjmp(env, result)  __builtin_longjmp(env, result)
#endif
`,"signal.h":`#pragma once

#if !defined(__wasm)
#include <sys/types.h>  // pid_t

#if defined(__APPLE__)
#define	SIGHUP     1
#define	SIGINT     2
#define	SIGQUIT    3
#define	SIGILL     4
#define	SIGTRAP    5
#define	SIGABRT    6
#define	SIGEMT     7
#define	SIGFPE     8
#define	SIGKILL    9
#define	SIGBUS     10
#define	SIGSEGV    11
#define	SIGSYS     12
#define	SIGPIPE    13
#define	SIGALRM    14
#define	SIGTERM    15
#define	SIGURG     16
#define	SIGSTOP    17
#define	SIGTSTP    18
#define	SIGCONT    19
#define	SIGCHLD    20
#define	SIGTTIN    21
#define	SIGTTOU    22
#define	SIGIO      23
#define	SIGXCPU    24
#define	SIGXFSZ    25
#define	SIGVTALRM  26
#define	SIGPROF    27
#define	SIGWINCH   28
#define	SIGINFO    29
#define	SIGUSR1    30
#define	SIGUSR2    31

#else
#define	SIGHUP     1
#define	SIGINT     2
#define	SIGQUIT    3
#define	SIGILL     4
#define	SIGTRAP    5
#define	SIGABRT    6
#define	SIGBUS     7
#define	SIGFPE     8
#define	SIGKILL    9
#define	SIGUSR1    10
#define	SIGSEGV    11
#define	SIGUSR2    12
#define	SIGPIPE    13
#define	SIGALRM    14
#define	SIGTERM    15
#define	SIGSTKFLT  16
#define	SIGCHLD    17
#define	SIGCONT    18
#define	SIGSTOP    19
#define	SIGTSTP    20
#define	SIGTTIN    21
#define	SIGTTOU    22
#define	SIGURG     23
#define	SIGXCPU    24
#define	SIGXFSZ    25
#define	SIGVTALRM  26
#define	SIGPROF    27
#define	SIGWINCH   28
#define	SIGIO      29
#define	SIGPWR     30
#define	SIGSYS     31

#define	SIGRTMIN   34
#define	SIGRTMAX   64
#endif

#define SIG_DFL  ((void (*)(int))0)

int kill(pid_t pid, int sig);
int raise(int sig);

void (*signal(int sig, void (*func)(int)))(int);
#endif
`,"stdarg.h":`#pragma once

#if defined(__GNUC__) && !defined(__XCC)

#include_next <stdarg.h>

#elif defined(__wasm)

typedef __builtin_va_list __gnuc_va_list;
typedef __gnuc_va_list va_list;

#define va_start(ap,p)    __builtin_va_start(ap,p)
#define va_end(ap)        __builtin_va_end(ap)
#define va_arg(ap,ty)     __builtin_va_arg(ap,ty)
#define va_copy(dst,src)  __builtin_va_copy(dst,src)

#elif (defined(__APPLE__) && defined(__aarch64__)) || defined(__riscv)
typedef void **va_list;

#define va_start(ap,p)    __builtin_va_start(ap,p)
#define va_end(ap)        /*(void)*/(ap = 0)
#define va_arg(ap, ty)    __builtin_va_arg(ap,ty)
#define va_copy(dst,src)  (dst = src)

#define __builtin_va_arg(ap, ty) ( \\
  *(ty *) \\
    ((__builtin_classify_type(ty) == __builtin_classify_type(struct{}) \\
      ? __va_arg_struct(ap, ty) \\
      : ((ap)++)  /* Assume little endian */ )))

# define __va_arg_struct(ap, ty) \\
    (sizeof(ty) <= 16 ? ({va_list __p=(ap); ap += (sizeof(ty) + 7) / 8; __p;}) \\
                      : (*((ap)++)))

#else  // not (__APPLE__ and __aarch64__) nor __riscv

#include <stdint.h>

struct __va_elem {
  unsigned int gp_offset;
  unsigned int fp_offset;
  void *overflow_arg_area;
  void *reg_save_area;
};

typedef struct __va_elem __builtin_va_list[1];

typedef __builtin_va_list __gnuc_va_list;
typedef __gnuc_va_list va_list;

#define va_start(ap,p)    __builtin_va_start(ap,p)
#define va_end(ap)        __builtin_va_end(ap)
#define va_arg(ap,ty)     __builtin_va_arg(ap,ty)
#define va_copy(dst,src)  __builtin_va_copy(dst,src)

#if defined(__aarch64__) || defined(__riscv)
#define __GP_REG_ARGS  (8)
#else
#define __GP_REG_ARGS  (6)
#endif
#define __FP_REG_ARGS  (8)
#define __WORD_SIZE    (8)
#define __DBL_SIZE     (8)

#define __GP_OFFSET_MAX  (__GP_REG_ARGS * __WORD_SIZE)
#define __FP_OFFSET_MAX  (__GP_OFFSET_MAX + __FP_REG_ARGS * __DBL_SIZE)

//

#define __va_arg_mem(ap, sz, align) ({ \\
  uintptr_t p = (uintptr_t)((ap)->overflow_arg_area); \\
  if ((align) > 8)  p = (p + 15) / 16 * 16; \\
  (ap)->overflow_arg_area = (void*)((p + (sz) + 7) & -8); \\
  (char*)p; })

#define __va_arg_gp(ap, sz, align) \\
  ((ap)->gp_offset < __GP_OFFSET_MAX \\
    ? (char*)(ap)->reg_save_area + ((ap)->gp_offset += __WORD_SIZE) - __WORD_SIZE \\
    : __va_arg_mem(ap, sz, align))

#define __va_arg_fp(ap, sz, align) \\
  ((ap)->fp_offset < __FP_OFFSET_MAX \\
    ? (char*)(ap)->reg_save_area + ((ap)->fp_offset += __DBL_SIZE) - __DBL_SIZE \\
    : __va_arg_mem(ap, sz, align))

#ifdef __aarch64__
# define __va_arg_struct(ap, ty)  (sizeof(ty) <= 16 \\
    ? __va_arg_gp(ap, sizeof(ty *), _Alignof(ty *)) \\
    : ((char*)*(ty **)__va_arg_gp(ap, sizeof(ty *), _Alignof(ty *))))
#else
# define __va_arg_struct(ap, ty)
# define __va_arg_struct(ap, ty)  ( \\
    sizeof(ty) <= 16 && (ap)->gp_offset + sizeof(ty) <= __GP_OFFSET_MAX \\
        ? ({ void *__p=(ap)->reg_save_area + (ap)->gp_offset; \\
             (ap)->gp_offset += (sizeof(ty) + (__WORD_SIZE - 1)) & -__WORD_SIZE; __p; }) \\
        : __va_arg_mem(ap, sizeof(ty), _Alignof(ty)) )

#endif

#ifndef __NO_FLONUM
#define __va_arg_fp_case(ap, ty) \\
  (__builtin_classify_type(ty) == __builtin_classify_type(double))
#else
#define __va_arg_fp_case(ap, ty)  0
#endif

#define __builtin_va_arg(ap, ty) ( \\
  *(ty *) \\
    (__va_arg_fp_case(ap, ty) \\
      ? __va_arg_fp(ap, sizeof(ty), _Alignof(ty)) \\
    : (__builtin_classify_type(ty) == __builtin_classify_type(int) || \\
       __builtin_classify_type(ty) == __builtin_classify_type(void*)) \\
      ? __va_arg_gp(ap, sizeof(ty), _Alignof(ty)) \\
    : __va_arg_struct(ap, ty)))

#define __builtin_va_copy(dest, src) ((dest)[0] = (src)[0])

#define __builtin_va_end(ap)  /* none */

#endif
`,"stdbool.h":`#pragma once

#ifndef __bool_true_false_are_defined
#define __bool_true_false_are_defined  1

#define bool   _Bool
#define false  ((_Bool)0)
#define true   ((_Bool)1)
#endif
`,"stddef.h":`#pragma once

#ifndef NULL
#define NULL  ((void*)0)
#endif

#define offsetof(S, mem)  ((size_t)&(((S *)0)->mem))

typedef unsigned long size_t;
typedef long ptrdiff_t;

//

#ifndef _WCHAR_T_DEFINED
#define _WCHAR_T_DEFINED
typedef unsigned int wchar_t;
#endif
`,"stdint.h":`#pragma once

#include <stddef.h>

typedef char            int8_t;
typedef unsigned char   uint8_t;

typedef short           int16_t;
typedef unsigned short  uint16_t;

typedef int             int32_t;
typedef unsigned int    uint32_t;

typedef          long long  int64_t;
typedef unsigned long long  uint64_t;

typedef               long  intptr_t;
typedef      unsigned long  uintptr_t;

typedef          long long  intmax_t;
typedef unsigned long long  uintmax_t;

#define INT8_MIN     -128
#define INT8_MAX     127
#define UINT8_MAX    255U

#define INT16_MIN    -32768
#define INT16_MAX    32767
#define UINT16_MAX   65535U

#define INT32_MIN    -2147483648
#define INT32_MAX    2147483647
#define UINT32_MAX   4294967295U

#define INT64_MIN    -9223372036854775808
#define INT64_MAX    9223372036854775807
#define UINT64_MAX   18446744073709551615U

#define INTMAX_MIN   INT64_MIN
#define INTMAX_MAX   INT64_MAX
#define UINTMAX_MAX  UINT64_MAX

#if defined(__ILP32__)
#define INTPTR_MIN   -2147483648L
#define INTPTR_MAX   2147483647L
#define UINTPTR_MAX  4294967295UL

#else
#define INTPTR_MIN   -9223372036854775808L
#define INTPTR_MAX   9223372036854775807L
#define UINTPTR_MAX  18446744073709551615UL
#endif

#define SIZE_MAX     UINTPTR_MAX
`,"stdio.h":`#pragma once

#include <stdarg.h>
#include <stddef.h>
#include <sys/types.h>  // ssize_t

#define EOF  (-1)

enum {
  SEEK_SET,  // 0
  SEEK_CUR,  // 1
  SEEK_END,  // 2
};

typedef struct FILE FILE;

#ifdef __APPLE__
extern FILE *__stdinp;
extern FILE *__stdoutp;
extern FILE *__stderrp;
#define stdin   __stdinp
#define stdout  __stdoutp
#define stderr  __stderrp

#elif defined(__riscv)

// Must match with newlib
struct _reent
{
  int _errno;

  struct FILE *_stdin, *_stdout, *_stderr;
};

extern struct _reent *_impure_ptr;

#define stdin   (_impure_ptr->_stdin)
#define stdout  (_impure_ptr->_stdout)
#define stderr  (_impure_ptr->_stderr)

#else
extern FILE *stdin;
extern FILE *stdout;
extern FILE *stderr;
#endif

FILE *fopen(const char *fileName, const char *mode);
FILE *fdopen(int fd, const char *mode);
int fclose(FILE *fp);
size_t fwrite(const void *buffer, size_t size, size_t count, FILE *fp);
size_t fread(void *buffer, size_t size, size_t count, FILE *fp);
int fflush(FILE *fp);
int fseek(FILE *fp, long offset, int origin);
long ftell(FILE *fp);
int feof(FILE *fp);
void clearerr(FILE *fp);
int rename(const char *oldpath, const char *newpath);
int remove(const char *fn);

int fgetc(FILE *fp);
int fputc(int c, FILE *fp);
char *fgets(char *s, int n, FILE *fp);
int fputs(const char *s, FILE *fp);
int puts(const char *s);
int ungetc(int c, FILE *fp);

#define getc(fp)     fgetc(fp)
#define getchar()    fgetc(stdin)
#define putc(c, fp)  fputc(c, fp)
#define putchar(c)   fputc(c, stdout)

int fprintf(FILE *fp, const char *fmt, ...);
int printf(const char *fmt, ...);
int sprintf(char *out, const char *fmt, ...);
int snprintf(char *, size_t n, const char *, ...);
int vprintf(const char *fmt, va_list ap);
int vsprintf(char *buf, const char *fmt, va_list ap);
int vfprintf(FILE *fp, const char *fmt, va_list ap);
int vsnprintf(char *out, size_t n, const char *fmt_, va_list ap);

int scanf(const char *restrict format, ...);
int fscanf(FILE *restrict fp, const char *restrict format, ...);
int vfscanf(FILE *restrict fp, const char *restrict format, va_list ap);
int sscanf(const char *restrict buffer, const char *restrict format, ...);
int vsscanf(const char *restrict buffer, const char *restrict format, va_list ap);

void perror(const char*);

int fileno(FILE *fp);
FILE *tmpfile(void);

ssize_t getline(char **lineptr, size_t *n, FILE *stream);

FILE *fmemopen(void *buf, size_t size, const char *mode);
FILE *open_memstream(char **ptr, size_t *sizeloc);

#if !defined(__wasm)
int renameat(int olddirfd, const char *oldpath, int newdirfd, const char *newpath);
#endif
`,"stdlib.h":`#pragma once

#include <stddef.h>  // size_t

#define RAND_MAX  (0x7fffffff)

#define EXIT_SUCCESS  0
#define EXIT_FAILURE  1

int atoi(const char *s);
long atol(const char *s);
long long atoll(const char *s);
void *malloc(size_t size);
void free(void *ptr);
void *realloc(void *ptr, size_t size);
void *calloc(size_t size, size_t n);

_Noreturn void exit(int code);
int atexit(void (*func)(void));

long strtol(const char *p, char **pp, int base);
unsigned long strtoul(const char *p, char **pp, int base);
long long strtoll(const char *p, char **pp, int base);
unsigned long long strtoull(const char *p, char **pp, int base);

int abs(int x);
long labs(long x);
long long llabs(long long x);

void qsort(void *base, size_t nmemb, size_t size, int (*compare)(const void*, const void*));
void *bsearch(const void *key, const void *base, size_t nmemb, size_t size,
              int (*compare)(const void*, const void*));

int rand(void);  // [0, RAND_MAX]
void srand(unsigned int seed);

#ifndef __NO_FLONUM
double atof(const char *p);
double strtod(const char* restrict p, char ** restrict pp);
float strtof(const char* restrict p, char ** restrict pp);
long double strtold(const char* restrict p, char ** restrict pp);
double drand48(void);                     // [0.0, 1.0)
double erand48(unsigned short xsubi[3]);  // [0.0, 1.0)
#endif
long lrand48(void);                       // [0, 1<<31)
long nrand48(unsigned short xsubi[3]);    // [0, 1<<31)
void srand48(long seedval);

int mkstemp(char *tmpl);
int mkstemps(char *tmpl, int suffixlen);

char *getenv(const char *varname);

#if !defined(__wasm)
int system(const char *command);
void abort(void);
#endif
`,"stdnoreturn.h":`#pragma once

#define noreturn  _Noreturn
`,"string.h":`#pragma once

#include <stddef.h>  // size_t

size_t strlen(const char *s);
size_t strnlen(const char *s, size_t n);

char *strchr(const char *s, int c);
char *strrchr(const char *s, int c);
char *strstr(const char *s1, const char *s2);

int strcmp(const char *p, const char *q);
int strncmp(const char *p, const char *q, size_t n);
int strcoll(const char *p, const char *q);

char *strcpy(char *dst, const char *src);
char *strncpy(char *dst, const char *src, size_t n);

char *stpcpy(char *dst, const char *src);
char *stpncpy(char *dst, const char *src, size_t n);

char *strcat(char *dst, const char *src);
char *strncat(char *dst, const char *src, size_t n);

char *strdup(const char *str);
char *strndup(const char *str, size_t size);

void *memcpy(void *dst, const void *src, size_t n);
void *memccpy(void *dst, const void *src, int c, size_t n);
void *memmove(void *dst, const void *src, size_t);
void *memset(void *buf, int val, size_t size);
void *memchr(const void *buf, int c, size_t n);
int memcmp(const void *buf1, const void *buf2, size_t n);

size_t strspn(const char *s, const char *accept);
size_t strcspn(const char *s, const char *reject);
char *strpbrk(const char *s, const char *accept);

char *strerror(int no);
int strerror_r(int no, char *dst, size_t n);

char *strtok(char *src, const char *delim);
char *strtok_r(char *src, const char *delim, char **ptr);
`,"strings.h":`#pragma once

#include <stddef.h>  // size_t

int strcasecmp(const char *p, const char *q);
int strncasecmp(const char *p, const char *q, size_t n);
`,"sys/ioctl.h":`#pragma once

#define NCC 8
struct termio {
        unsigned short c_iflag;         /* input mode flags */
        unsigned short c_oflag;         /* output mode flags */
        unsigned short c_cflag;         /* control mode flags */
        unsigned short c_lflag;         /* local mode flags */
        unsigned char c_line;           /* line discipline */
        unsigned char c_cc[NCC];        /* control characters */
};

// /usr/include/asm-generic/ioctls.h
#define TCGETA          (0x5405)

#ifdef __cplusplus
extern "C" {
#endif

int ioctl(int fd, int request, ...);

#ifdef __cplusplus
}  // extern "C"
#endif
`,"sys/random.h":`#pragma once

#include <stddef.h>  // size_t
#include <sys/types.h>  // ssize_t

#define GRND_NONBLOCK (0x0001)
#define GRND_RANDOM   (0x0002)

ssize_t getrandom(void *buf, size_t buflen, unsigned int flags);
`,"sys/stat.h":`#pragma once

#include <time.h>  // timespec
#include <stddef.h>  // size_t
#include <stdint.h>
#include <sys/types.h>  // off_t

typedef unsigned long ino_t;
typedef uint32_t uid_t;
typedef uint32_t gid_t;
typedef unsigned long blkcnt_t;

#if defined(__APPLE__)
typedef int32_t dev_t;
typedef uint16_t mode_t;
typedef uint16_t nlink_t;
typedef int32_t blksize_t;

// __DARWIN_STRUCT_STAT64
struct stat {
  dev_t       st_dev;                 /* [XSI] ID of device containing file */
  mode_t      st_mode;                /* [XSI] Mode of file (see below) */
  nlink_t     st_nlink;               /* [XSI] Number of hard links */
  uint64_t    st_ino;                 /* [XSI] File serial number */
  uid_t       st_uid;                 /* [XSI] User ID of the file */
  gid_t       st_gid;                 /* [XSI] Group ID of the file */
  dev_t       st_rdev;                /* [XSI] Device ID */

  // __DARWIN_STRUCT_STAT64_TIMES
  struct timespec st_atimespec;           /* time of last access */
  struct timespec st_mtimespec;           /* time of last data modification */
  struct timespec st_ctimespec;           /* time of last status change */
  struct timespec st_birthtimespec;       /* time of file creation(birth) */

  off_t       st_size;                /* [XSI] file size, in bytes */
  blkcnt_t    st_blocks;              /* [XSI] blocks allocated for file */
  blksize_t   st_blksize;             /* [XSI] optimal blocksize for I/O */
  uint32_t    st_flags;               /* user defined flags for file */
  uint32_t    st_gen;                 /* file generation number */
  int32_t     st_lspare;              /* RESERVED: DO NOT USE! */
  int64_t     st_qspare[2];           /* RESERVED: DO NOT USE! */
};
#elif defined(__x86_64__)
typedef unsigned long dev_t;
typedef int mode_t;
typedef unsigned long nlink_t;
typedef unsigned long blksize_t;

struct stat {
  dev_t     st_dev;
  ino_t     st_ino;
  nlink_t   st_nlink;
  mode_t    st_mode;
  uid_t     st_uid;
  gid_t     st_gid;
  int __pad0;
  dev_t     st_rdev;
  off_t     st_size;
  blksize_t st_blksize;
  blkcnt_t  st_blocks;

  struct timespec st_atim;
  struct timespec st_mtim;
  struct timespec st_ctim;

#define st_atime st_atim.tv_sec
#define st_mtime st_mtim.tv_sec
#define st_ctime st_ctim.tv_sec

  /*__syscall_slong_t*/ long __glibc_reserved[3];
};

#else
typedef unsigned long dev_t;
typedef int mode_t;
typedef unsigned int nlink_t;
typedef unsigned long blksize_t;

struct stat {
  dev_t     st_dev;
  ino_t     st_ino;
  mode_t    st_mode;
  nlink_t   st_nlink;
  uid_t     st_uid;
  gid_t     st_gid;
  dev_t     st_rdev;
  dev_t __pad1;
  off_t     st_size;
  blksize_t st_blksize;
  blkcnt_t  st_blocks;

  struct timespec st_atim;
  struct timespec st_mtim;
  struct timespec st_ctim;

#define st_atime st_atim.tv_sec
#define st_mtime st_mtim.tv_sec
#define st_ctime st_ctim.tv_sec

  int __glibc_reserved[2];
};
#endif

int mkdir(const char *pathname, mode_t mode);
int mkdirat(int dirfd, const char *pathname, mode_t mode);

int chmod(const char *pathname, mode_t mode);
int fchmodat(int dirfd, const char *pathname, mode_t mode, int flags);

#define S_IFMT    0170000
#define S_IFIFO   0010000
#define S_IFCHR   0020000
#define S_IFDIR   0040000
#define S_IFBLK   0060000
#define S_IFREG   0100000
#define S_IFLNK   0120000
#define S_IFSOCK  0140000

#define S_ISREG(m)   (((m) & S_IFMT) == S_IFREG)
#define S_ISDIR(m)   (((m) & S_IFMT) == S_IFDIR)
#define S_ISCHR(m)   (((m) & S_IFMT) == S_IFCHR)
#define S_ISBLK(m)   (((m) & S_IFMT) == S_IFBLK)
#define S_ISLNK(m)   (((m) & S_IFMT) == S_IFLNK)
#define S_ISSOCK(m)  (((m) & S_IFMT) == S_IFSOCK)
#define S_ISFIFO(m)  (((m) & S_IFMT) == S_IFFIFO)

int stat(const char *pathname, struct stat *buf);
int fstat(int fd, struct stat *buf);
int lstat(const char *pathname, struct stat *buf);
int fstatat(int fd, const char *pathname, struct stat *buf, int flag);

#if defined(__APPLE__)
// Patch for Rosetta2/x64
int stat64(const char *pathname, struct stat *buf);
int fstat64(int fd, struct stat *buf);
int lstat64(const char *pathname, struct stat *buf);
int fstatat64(int fd, const char *pathname, struct stat *buf, int flag);
#define stat(pathname, buf)   stat64(pathname, buf)
#define fstat(pathname, buf)  fstat64(pathname, buf)
#define lstat(pathname, buf)  lstat64(pathname, buf)
#define fstatat(fd, p, b, f)  fstatat64(fd, p, b, f)
#endif
`,"sys/types.h":`#pragma once

typedef long ssize_t;

typedef long off_t;

#if !defined(__wasm)
typedef int pid_t;
#endif
`,"sys/wait.h":`#pragma once

#if !defined(__wasm)
#include <sys/types.h>  // pid_t

#define _WSTOPPED       0x7f
#define WEXITSTATUS(x)  (((x) >> 8) & 0xff)
#define WTERMSIG(x)     ((x) & 0x7f)
#define WSTOPSIG(x)     ((x) >> 8)
#define WIFEXITED(x)    (WTERMSIG(x) == 0)
#define WIFSIGNALED(x)  (WTERMSIG(x) != _WSTOPPED && WTERMSIG(x) != 0)  // (((signed char) (((status) & 0x7f) + 1) >> 1) > 0)

#if defined(__APPLE__)
#define WIFSTOPPED(x)   (WTERMSIG(x) == _WSTOPPED && WSTOPSIG(x) != 0x13)
#define WIFCONTINUED(x) (_WSTATUS(x) == _WSTOPPED && WSTOPSIG(x) == 0x13)

#else
#define __W_CONTINUED   0xffff
#define WIFSTOPPED(x)   (WTERMSIG(x) == _WSTOPPED)
#define WIFCONTINUED(x) ((x) == __W_CONTINUED)
#endif

struct rusage;

pid_t wait(int *status);
pid_t waitpid(pid_t, int*, int);
pid_t wait4(pid_t pid, int *status, int options, struct rusage *usage);
#endif
`,"time.h":`#pragma once

typedef long time_t;

struct timespec {
  time_t tv_sec;
  long tv_nsec;
};

typedef enum {
  CLOCK_REALTIME = 0,
  CLOCK_REALTIME_COARSE = 5,
} clockid_t;

time_t time(time_t *timer);
int clock_gettime(clockid_t clk_id, struct timespec *tp);
`,"unistd.h":`#pragma once

#include <stddef.h>  // size_t
#include <stdint.h>  // intptr_t, uint64_t
#include <sys/types.h>  // ssize_t, pid_t, off_t

#define STDIN_FILENO   (0)
#define STDOUT_FILENO  (1)
#define STDERR_FILENO  (2)

struct clone_args {
  uint64_t flags;        /* Flags bit mask */
  uint64_t pidfd;        /* Where to store PID file descriptor
                            (int *) */
  uint64_t child_tid;    /* Where to store child TID,
                            in child's memory (pid_t *) */
  uint64_t parent_tid;   /* Where to store child TID,
                            in parent's memory (pid_t *) */
  uint64_t exit_signal;  /* Signal to deliver to parent on
                            child termination */
  uint64_t stack;        /* Pointer to lowest byte of stack */
  uint64_t stack_size;   /* Size of stack */
  uint64_t tls;          /* Location of new TLS */
  uint64_t set_tid;      /* Pointer to a pid_t array
                            (since Linux 5.5) */
  uint64_t set_tid_size; /* Number of elements in set_tid
                            (since Linux 5.5) */
  uint64_t cgroup;       /* File descriptor for target cgroup
                            of child (since Linux 5.7) */
};

ssize_t write(int fd, const void *str, size_t len);
int close(int fd);
ssize_t read(int fd, void *buf, size_t size);
off_t lseek(int fd, off_t offset, int whence);
int unlink(const char *pathname);
int rmdir(const char *pathname);
char *getcwd(char *buffer, size_t size);
int chdir(const char *path);

int brk(void *addr);
void *sbrk(intptr_t increment);

#if !defined(__wasm)
int unlinkat(int dirfd, const char *pathname, int flags);
int dup(int);
int pipe(int*);
int pipe2(int *pipefd, int flag);
int isatty(int fd);

pid_t fork(void);
long clone3(struct clone_args *cl_args, size_t size);
int execvp(const char *, char *const[]);
int execve(const char *, char *const[], char *const[]);

pid_t getpid(void);
pid_t getppid(void);
#endif
`,"wchar.h":`#pragma once

#ifndef _WCHAR_T_DEFINED
#define _WCHAR_T_DEFINED
typedef unsigned int wchar_t;
#endif
`};var f={SUCCESS:0,BADF:8,EXIST:20,INVAL:28,ISDIR:31,NOENT:44,NOSYS:52,NOTDIR:54},S={CHARACTER_DEVICE:2,DIRECTORY:3,REGULAR_FILE:4},A={CREAT:1,DIRECTORY:2,EXCL:4,TRUNC:8},O={APPEND:1},g=class extends Error{constructor(n){super(`exit(${n})`),this.code=n}};function F(p){let n=[];for(let s of p.split("/"))s===""||s==="."||(s===".."?n.pop():n.push(s));return"/"+n.join("/")}var R=class{constructor(){this.files=new Map}writeFile(n,s){typeof s=="string"&&(s=new TextEncoder().encode(s)),this.files.set(F(n),{buf:s,size:s.length})}readFile(n){let s=this.files.get(F(n));return s===void 0?void 0:s.buf.subarray(0,s.size)}write(n,s,t){n=F(n);let e=this.files.get(n);e===void 0&&this.files.set(n,e={buf:new Uint8Array(0),size:0});let i=s+t.length;if(i>e.buf.length){let d=new Uint8Array(Math.max(i,2*e.buf.length,256));d.set(e.buf.subarray(0,e.size)),e.buf=d}s>e.size&&e.buf.fill(0,e.size,s),e.buf.set(t,s),e.size=Math.max(e.size,i)}size(n){let s=this.files.get(F(n));return s===void 0?0:s.size}truncate(n){this.writeFile(n,new Uint8Array(0))}readText(n){let s=this.readFile(n);return s===void 0?void 0:new TextDecoder().decode(s)}unlink(n){return this.files.delete(F(n))}isDir(n){if(n=F(n),n==="/")return!0;let s=n+"/";for(let t of this.files.keys())if(t.startsWith(s))return!0;return!1}},T=class{constructor(n={}){this.args=n.args||[],this.env=n.env||{},this.fs=n.fs||new R,this.stdin=n.stdin||(()=>null),this.stdout=n.stdout||(()=>{}),this.stderr=n.stderr||(()=>{}),this.memory=null,this.stdinBuffer=new Uint8Array(0),this.stdinEOF=!1,this.fds=new Map([[0,{type:"stdin"}],[1,{type:"stdout"}],[2,{type:"stderr"}],[3,{type:"dir",path:"/",preopen:"/"}],[4,{type:"dir",path:"/",preopen:"."}]]),this.nextFd=5,this.imports=this.makeImports()}setMemory(n){this.memory=n}view(){return new DataView(this.memory.buffer)}bytes(){return new Uint8Array(this.memory.buffer)}readString(n,s){return new TextDecoder().decode(this.bytes().subarray(n,n+s))}iovecs(n,s){let t=this.view(),e=[];for(let i=0;i<s;i++)e.push([t.getUint32(n+8*i,!0),t.getUint32(n+8*i+4,!0)]);return e}resolvePath(n,s,t){let e=this.fds.get(n);if(e===void 0||e.type!=="dir")return null;let i=this.readString(s,t);return F(i.startsWith("/")?i:e.path+"/"+i)}fillStdin(){if(this.stdinEOF)return;let n=this.stdin();if(n==null){this.stdinEOF=!0;return}typeof n=="string"&&(n=new TextEncoder().encode(n));let s=new Uint8Array(this.stdinBuffer.length+n.length);s.set(this.stdinBuffer),s.set(n,this.stdinBuffer.length),this.stdinBuffer=s}makeImports(){let n=this,s={args_sizes_get(t,e){let i=n.view(),d=n.args.map(_=>new TextEncoder().encode(_+"\0"));return i.setUint32(t,d.length,!0),i.setUint32(e,d.reduce((_,o)=>_+o.length,0),!0),f.SUCCESS},args_get(t,e){let i=n.view(),d=n.bytes();return n.args.forEach((_,o)=>{let a=new TextEncoder().encode(_+"\0");i.setUint32(t+4*o,e,!0),d.set(a,e),e+=a.length}),f.SUCCESS},environ_sizes_get(t,e){let i=n.view(),d=Object.entries(n.env).map(([_,o])=>new TextEncoder().encode(`${_}=${o}\0`));return i.setUint32(t,d.length,!0),i.setUint32(e,d.reduce((_,o)=>_+o.length,0),!0),f.SUCCESS},environ_get(t,e){let i=n.view(),d=n.bytes();return Object.entries(n.env).forEach(([_,o],a)=>{let l=new TextEncoder().encode(`${_}=${o}\0`);i.setUint32(t+4*a,e,!0),d.set(l,e),e+=l.length}),f.SUCCESS},clock_time_get(t,e,i){let d=BigInt(Math.round((t===0?Date.now():performance.now())*1e6));return n.view().setBigUint64(i,d,!0),f.SUCCESS},clock_res_get(t,e){return n.view().setBigUint64(e,1000n,!0),f.SUCCESS},random_get(t,e){return crypto.getRandomValues(n.bytes().subarray(t,t+e)),f.SUCCESS},proc_exit(t){throw new g(t)},sched_yield(){return f.SUCCESS},fd_write(t,e,i,d){let _=n.fds.get(t);if(_===void 0)return f.BADF;let o=0,a=[];for(let[r,u]of n.iovecs(e,i))a.push(n.bytes().slice(r,r+u)),o+=u;let l=new Uint8Array(o),c=0;for(let r of a)l.set(r,c),c+=r.length;if(_.type==="stdout")n.stdout(l);else if(_.type==="stderr")n.stderr(l);else if(_.type==="file"){let r=_.append?n.fs.size(_.path):_.pos;n.fs.write(_.path,r,l),_.pos=r+o}else return f.BADF;return n.view().setUint32(d,o,!0),f.SUCCESS},fd_read(t,e,i,d){let _=n.fds.get(t);if(_===void 0)return f.BADF;let o=0;if(_.type==="stdin"){n.stdinBuffer.length===0&&n.fillStdin();for(let[a,l]of n.iovecs(e,i)){let c=Math.min(l,n.stdinBuffer.length);if(n.bytes().set(n.stdinBuffer.subarray(0,c),a),n.stdinBuffer=n.stdinBuffer.subarray(c),o+=c,c<l)break}}else if(_.type==="file"){let a=n.fs.readFile(_.path)||new Uint8Array(0);for(let[l,c]of n.iovecs(e,i)){let r=Math.max(0,Math.min(c,a.length-_.pos));if(n.bytes().set(a.subarray(_.pos,_.pos+r),l),_.pos+=r,o+=r,r<c)break}}else return f.BADF;return n.view().setUint32(d,o,!0),f.SUCCESS},fd_seek(t,e,i,d){let _=n.fds.get(t);if(_===void 0||_.type!=="file")return f.BADF;let o=n.fs.size(_.path),a=Number(e);return _.pos=i===0?a:i===1?_.pos+a:o+a,n.view().setBigUint64(d,BigInt(_.pos),!0),f.SUCCESS},fd_tell(t,e){let i=n.fds.get(t);return i===void 0||i.type!=="file"?f.BADF:(n.view().setBigUint64(e,BigInt(i.pos),!0),f.SUCCESS)},fd_close(t){return n.fds.has(t)?(t>4&&n.fds.delete(t),f.SUCCESS):f.BADF},fd_sync(){return f.SUCCESS},fd_fdstat_get(t,e){let i=n.fds.get(t);if(i===void 0)return f.BADF;let d=n.view(),_=i.type==="dir"?S.DIRECTORY:i.type==="file"?S.REGULAR_FILE:S.CHARACTER_DEVICE;return d.setUint8(e,_),d.setUint16(e+2,0,!0),d.setBigUint64(e+8,0xffffffffffffffffn,!0),d.setBigUint64(e+16,0xffffffffffffffffn,!0),f.SUCCESS},fd_fdstat_set_flags(){return f.SUCCESS},fd_prestat_get(t,e){let i=n.fds.get(t);if(i===void 0||i.preopen===void 0)return f.BADF;let d=n.view();return d.setUint8(e,0),d.setUint32(e+4,new TextEncoder().encode(i.preopen).length,!0),f.SUCCESS},fd_prestat_dir_name(t,e,i){let d=n.fds.get(t);return d===void 0||d.preopen===void 0?f.BADF:(n.bytes().set(new TextEncoder().encode(d.preopen).subarray(0,i),e),f.SUCCESS)},fd_filestat_get(t,e){let i=n.fds.get(t);return i===void 0?f.BADF:i.type==="file"?n.filestat(e,S.REGULAR_FILE,n.fs.size(i.path)):i.type==="dir"?n.filestat(e,S.DIRECTORY,0):n.filestat(e,S.CHARACTER_DEVICE,0)},path_filestat_get(t,e,i,d,_){let o=n.resolvePath(t,i,d);if(o===null)return f.BADF;let a=n.fs.readFile(o);return a!==void 0?n.filestat(_,S.REGULAR_FILE,a.length):n.fs.isDir(o)?n.filestat(_,S.DIRECTORY,0):f.NOENT},path_open(t,e,i,d,_,o,a,l,c){let r=n.resolvePath(t,i,d);if(r===null)return f.BADF;let u=n.fs.readFile(r);if(u===void 0){if(n.fs.isDir(r)){let b=n.nextFd++;return n.fds.set(b,{type:"dir",path:r}),n.view().setUint32(c,b,!0),f.SUCCESS}if(!(_&A.CREAT))return f.NOENT;u=new Uint8Array(0),n.fs.writeFile(r,u)}else{if(_&A.DIRECTORY)return f.NOTDIR;if(_&A.CREAT&&_&A.EXCL)return f.EXIST;_&A.TRUNC&&n.fs.writeFile(r,new Uint8Array(0))}let E=n.nextFd++;return n.fds.set(E,{type:"file",path:r,pos:0,append:!!(l&O.APPEND)}),n.view().setUint32(c,E,!0),f.SUCCESS},path_unlink_file(t,e,i){let d=n.resolvePath(t,e,i);return d===null?f.BADF:n.fs.unlink(d)?f.SUCCESS:f.NOENT},path_create_directory(){return f.SUCCESS},path_remove_directory(){return f.SUCCESS},path_rename(t,e,i,d,_,o){let a=n.resolvePath(t,e,i),l=n.resolvePath(d,_,o),c=n.fs.readFile(a);return c===void 0?f.NOENT:(n.fs.writeFile(l,c),n.fs.unlink(a),f.SUCCESS)},poll_oneoff(){return f.NOSYS}};return new Proxy(s,{get(t,e){return e in t?t[e]:()=>f.NOSYS}})}filestat(n,s,t){let e=this.view();for(let i=0;i<64;i+=8)e.setBigUint64(n+i,0n,!0);return e.setUint8(n+16,s),e.setBigUint64(n+32,BigInt(t),!0),f.SUCCESS}};var M=`#line 1 "<repl>"
void __repl_show(const char *type, int kind, int size, int count, const void *p,
                 const char *desc);
void *__repl_check_ptr(const void *p, const char *where);
long long __repl_check_index(long long index, long long length, const char *where);
`,I="/tmp/.repl",D=[[/divide by zero|division by zero/i,"division by zero"],[/call stack|too much recursion|stack overflow/i,"stack overflow (infinite recursion?)"],[/out of bounds/i,"invalid memory access"],[/integer overflow/i,"integer overflow"],[/unrepresentable|float.*integer/i,"float to integer conversion out of range"],[/indirect call|signature mismatch|null function|function signature/i,"invalid function pointer"],[/unreachable/i,"unreachable code reached"]],y=class extends Error{};function U(p){if(p instanceof y)return`Runtime error: ${p.message}
`;let n=p?.message??String(p);for(let[s,t]of D)if(s.test(n))return`Runtime error: ${t}
`;return`Runtime error: ${n}
`}function N(p){let n={data:new Map,dataEnd:0,tableEnd:0};for(let s of p.split(`
`)){let[t,e,i]=s.split(" ");switch(t){case"D":n.data.set(e,Number(i));break;case"DATA_END":n.dataEnd=Number(e);break;case"TABLE_END":n.tableEnd=Number(e);break}}return n}var L=class{constructor(n,s){this.ccModule=n,this.fs=s}async compile(n){let s=new TextDecoder,t="",e=new T({args:["cc",...n],fs:this.fs,stdout:_=>{t+=s.decode(_)},stderr:_=>{t+=s.decode(_)}}),i=await WebAssembly.instantiate(this.ccModule,{wasi_snapshot_preview1:e.imports});e.setMemory(i.exports.memory);let d=0;try{i.exports._start()}catch(_){if(!(_ instanceof g))throw _;d=_.code}for(let _ of[...this.fs.files.keys()])(_.startsWith("/tmp/tmp")||_.startsWith("/tmp/xcc-"))&&this.fs.unlink(_);return{status:d,messages:t}}},x=class p{static async create(n){let s=new p(n);return await s.init(),s}constructor(n){this.options=n,this.fs=n.fs??new R;for(let[s,t]of Object.entries(n.headers??{}))this.fs.writeFile(`/usr/include/${s}`,t);this.compiler=new L(n.ccModule,this.fs),this.cells=[],this.count=0}async init(){let{runtimeModule:n,runtimeMap:s,stdout:t,stderr:e,stdin:i}=this.options,d=new TextDecoder,_=new TextDecoder,o=new TextDecoder;this.wasi=new T({fs:this.fs,stdout:r=>t(_.decode(r,{stream:!0})),stderr:r=>e(o.decode(r,{stream:!0})),stdin:i});let a=r=>{let u=new Uint8Array(this.exports.memory.buffer,r);return d.decode(u.subarray(0,u.indexOf(0)))},l={__repl_result:(r,u)=>{let E=new Uint8Array(this.exports.memory.buffer,r,u);this.result=d.decode(E)},__repl_runtime_error:r=>{throw new y(a(r))}},c=await WebAssembly.instantiate(n,{wasi_snapshot_preview1:this.wasi.imports,env:l});this.exports=c.exports,this.wasi.setMemory(this.exports.memory),this.exports.__repl_init(),this.data=N(s).data,this.functions=new Map;for(let[r,u]of Object.entries(this.exports))typeof u=="function"&&this.functions.set(r,u);this.cellFunctions=new Set,this.wrappers=new Map}source(n,s){let t=this.cells.map(e=>`#line 1 "${e.name}"
${e.code}
;
`).join("");return`${M}${t}#line 1 "${s}"
${n}
`}importFunction(n){if(!this.cellFunctions.has(n)){let s=this.functions.get(n);if(s===void 0)throw new Error(`undefined reference to \`${n}'`);return s}return this.wrappers.has(n)||this.wrappers.set(n,(...s)=>this.functions.get(n)(...s)),this.wrappers.get(n)}async run(n){let{stderr:s}=this.options,t=`cell[${++this.count}]`,e=this.fs;this.result=void 0,e.writeFile(`${I}/cell.c`,this.source(n,t)),e.writeFile(`${I}/in.map`,[...this.data].map(([m,h])=>`D ${m} ${h}
`).join("")),e.unlink(`${I}/cell.wasm`);let i=this.exports.__indirect_function_table,d=this.exports.sbrk(0),_=d+15&-16,o=i.length,{status:a,messages:l}=await this.compiler.compile([`--repl-cell=${t}`,"-nostdlib","--entry-point=","-I/","-Wl,--side-module","-Wl,--allow-undefined","-Wl,--export-all",`-Wl,--data-base=${_}`,`-Wl,--table-base=${o}`,`-Wl,--map-in=${I}/in.map`,`-Wl,--map-out=${I}/out.map`,"-o",`${I}/cell.wasm`,`${I}/cell.c`]);if(l&&s(l),a!==0)return{status:"error"};let c=N(e.readText(`${I}/out.map`));c.dataEnd>d&&this.exports.sbrk(c.dataEnd-d),c.tableEnd>i.length&&i.grow(c.tableEnd-i.length);let r=this,u=new Proxy({memory:this.exports.memory,__indirect_function_table:i,__stack_pointer:this.exports.__stack_pointer},{get(m,h){return h in m?m[h]:r.importFunction(h)}}),E;try{E=(await WebAssembly.instantiate(e.readFile(`${I}/cell.wasm`),{env:u})).instance}catch(m){return s(`${t}: ${m.message}
`),{status:"error"}}this.cells.push({name:t,code:n});for(let[m,h]of c.data)this.data.set(m,h);for(let[m,h]of Object.entries(E.exports))typeof h!="function"||m==="__repl_cell"||(this.functions.set(m,h),this.cellFunctions.add(m));let b="ok",v=E.exports.__repl_cell;if(v!==void 0){let m=this.exports.__stack_pointer.value;try{v()}catch(h){this.exports.__stack_pointer.value=m,h instanceof g?h.code!==0&&s(`exit(${h.code})
`):(b="exception",s(U(h)))}}return this.exports.__repl_flush(),{status:b,result:this.result}}};var k=new URL("../build/cc.wasm",import.meta.url),H=new URL("../build/runtime.wasm",import.meta.url);export{x as CRepl,R as MemFS,T as WASI,g as WASIExit,L as WasmCompiler,k as ccWasmURL,C as headers,P as runtimeMap,H as runtimeWasmURL};
