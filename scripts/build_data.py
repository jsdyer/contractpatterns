import json,shutil,subprocess
from pathlib import Path
from common import validate
from example import example_card
from xml.sax.saxutils import escape

def assemble(root,stage):
    current=validate(json.loads((root/'data/current.json').read_text()))
    history=json.loads((root/'data/history.json').read_text())
    if not history:raise ValueError('Missing archive provenance')
    from revisions import replay
    differences,history,current["changes"] = replay(root,history,current)
    page = stage / 'index.html'
    page.write_text(page.read_text().replace('<!-- current-example -->', example_card(current, history)), encoding='utf-8')
    shutil.copytree(root/'data',stage/'data')
    for name, value in [("current", current), ("history", history)]:
        (stage / "data" / (name + ".json")).write_text(
            json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    from lobby import register_rows
    (stage/'data/vendor-register.json').write_text(json.dumps(register_rows(current),ensure_ascii=False,separators=(',',':'))+'\n')
    from recipients import canada
    (stage/'data/recipients.json').write_text(json.dumps(canada(current),ensure_ascii=False,separators=(',',':'))+'\n')
    (stage/'data/revisions.json').write_text(json.dumps(differences,ensure_ascii=False)+'\n')
    try:
        subprocess.run(['node', Path(__file__).with_name('compact.mjs'), stage/'data'], check=True)
    except subprocess.CalledProcessError as exc:
        raise ValueError('Browser data checks failed') from exc
    # Reuse the source check time; rebuilding must never make a capture newer.
    (stage/'data/status.json').write_text(json.dumps({'checked_at': current.get('checked_at'), 'captured_at': current['captured_at']})+'\n')
    shutil.copytree(root/'archive',stage/'archive')
    tool=json.loads((root/'tool.json').read_text());url='https://coolcode.ca/'+tool['id']+'/'
    items=[]
    for entry in reversed(history[-52:]):
        detail='Initial baseline' if entry['initial'] else f"{entry['added']} added, {entry['changed']} changed, {entry['removed']} absent from this capture"
        items.append('<item><title>'+escape(entry['captured_at']+' · '+detail)+'</title><link>'+url+'</link><guid>'+url+entry['file']+'</guid><description>'+escape(entry['coverage'])+'</description></item>')
    (stage/'feed.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+escape(tool['title']+' · snapshot diary')+'</title><link>'+url+'</link><description>New captures and observed changes; baseline is not a historical event.</description>'+''.join(items)+'</channel></rss>')
