"""Add the desktop export choice to the staged 7.4 editor."""


def apply_workflow(page):
    def replace(old, new):
        nonlocal page
        if page.count(old) != 1:
            raise ValueError('Expected one desktop editor marker: ' + old[:100])
        page = page.replace(old, new, 1)

    replace(
        '<button id="expGo">Render → WAV</button>',
        '<button id="expGo">Render → WAV</button>'
        '<button id="expWavTracks">Export WAV tracks (.zip)</button>',
    )
    replace(
        "$('nxStems').onclick=async()=>{",
        "async function exportTracks(format){\n"
        "  if($('expGo').disabled)return;",
    )
    replace(
        "btn.disabled=$('expGo').disabled=true;$('expOut').replaceChildren();const files=[];",
        "const buttons=[$('expGo'),$('nxStems'),$('expWavTracks')];\n"
        "  buttons.forEach(button=>button.disabled=true);\n"
        "  $('expOut').replaceChildren();const files=[];",
    )
    replace(
        "const msg=x=>txt('expMsg',x),btn=$('nxStems'),bars=",
        "const msg=x=>txt('expMsg',x),bars=",
    )
    replace(
        "    files.push(['Open in Live.txt'",
        """    if(format==='wav'){
      const instructions=[
        project,`${bpm} BPM · ${beat.sig.join('/')} · ${bars} bars`,
        'Extract the ZIP. Import all WAVs at the first bar (1.1.1) with time stretching disabled.',
        'Stereo 44.1 kHz, 16-bit PCM. Pan, inserts and channel levels are printed. The master chain is excluded.',
        'Drums.mid is included when the drum lane is exported. It is optional and uses your own kit.',
        ...reductions
      ].join('\\n\\n');
      files.push(['Import WAV tracks.txt',new Blob([instructions])]);
      msg('Packing WAV tracks…');
      const zip=await archive(files);
      const link=el('a','Download WAV tracks · '+(zip.size/1048576).toFixed(1)+' MB');
      if(stemURL)URL.revokeObjectURL(stemURL);
      link.href=stemURL=URL.createObjectURL(zip);
      link.download=(slug(project).slice(0,60)||'studio')+'-'+bpm+'bpm-WAV-Tracks.zip';
      link.className='dl';$('expOut').append(link);
      msg(use.length+' audio tracks aligned to the first bar');
      return;
    }
    files.push(['Open in Live.txt'""",
    )
    replace(
        "}catch(x){msg(x.message)}finally{btn.disabled=$('expGo').disabled=false}\n};",
        "}catch(x){msg(x.message)}finally{buttons.forEach(button=>button.disabled=false)}\n"
        "}\n"
        "$('nxStems').onclick=()=>exportTracks('ableton');\n"
        "$('expWavTracks').onclick=()=>exportTracks('wav');",
    )
    return page
