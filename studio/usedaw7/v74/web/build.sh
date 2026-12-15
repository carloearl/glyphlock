#!/bin/bash
set -eu
base=$PWD/tools/usr
export LD_LIBRARY_PATH=$base/lib/x86_64-linux-gnu
export PATH=$base/bin:$base/lib/llvm-19/bin:$PATH
cd flite-2.2
clang --target=wasm32-wasi --sysroot="$base" -mexec-model=reactor -O2 -DNDEBUG -DCST_NO_SOCKETS -DDIE_ON_ERROR -Wno-incompatible-function-pointer-types -Wno-deprecated-non-prototype -Wno-incompatible-pointer-types -Wno-implicit-function-declaration -Iinclude -Ilang/usenglish -Ilang/cmulex -Ilang/cmu_us_kal16 -Isrc/regex -ffunction-sections -fdata-sections -Wl,--strip-all -Wl,-z,stack-size=524288 -Wl,--max-memory=67108864 -Wl,--export=lyrics,--export=analyze,--export=sheet,--export=sing,--export=pcm,--export=clear_line \
 ../singer.c src/cg/cst_cg.c src/hrg/*.c src/lexicon/*.c src/regex/*.c src/speech/{cst_lpcres,cst_track,cst_wave,cst_wave_utils,rateconv,g72x,g721}.c src/stats/*.c src/synth/{cst_ffeatures,cst_phoneset,cst_synth,cst_utt_utils,cst_voice,flite}.c src/utils/{cst_alloc,cst_endian,cst_features,cst_file_stdio,cst_mmap_none,cst_string,cst_tokenstream,cst_val,cst_val_const,cst_val_user,cst_wchar}.c src/wavesynth/*.c src/audio/au_streaming.c lang/cmulex/{cmu_lts_rules,cmu_lts_model,cmu_lex,cmu_lex_entries,cmu_lex_data,cmu_postlex}.c lang/usenglish/*.c lang/cmu_us_kal16/*.c -lm -o ../voice.wasm
