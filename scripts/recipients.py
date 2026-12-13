"""Two independent projections. No inference of supplier tiers in Canadian data."""
from datetime import date
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

TARGET = Path(__file__).resolve().parents[1] / 'data/subcontracts.json'
USA = 'https://api.usaspending.gov/api/v2/search/spending_by_award/'
FIELDS = [
    'Awarding Agency','Prime Award ID','Prime Award Recipient UEI','Prime Recipient Name',
    'Sub-Award Amount','Sub-Award Date','Sub-Award ID','Sub-Award Type','Sub-Awardee Name',
    'Sub-Recipient Location','Sub-Recipient UEI'
]


def canada(current):
    rows = []
    awards = 0
    for row in current['records']:
        if row['kind'] != 'Award':
            continue
        awards += 1
        if not row['vendor_key'] or row['vendor'] == 'Not reported' or (row['original_value'] or 0) <= 0:
            continue
        rows.append(dict(buyer=row['department'], buyerId=row['department_id'], name=row['vendor'],
                         key=row['vendor_key'], date=row['date'], ref=row['reference'],
                         award=row['contract'], value=row['original_value']))
    return dict(checked=current['captured_at'][:10], window=[current['window_start'], current['window_end']],
                skipped=awards-len(rows), rows=rows)


def normalize(row, fy):
    when = date.fromisoformat(row['Sub-Award Date'])
    location = row['Sub-Recipient Location']
    award = row['prime_award_generated_internal_id']
    if (when.year + (when.month >= 10) != fy or row['Sub-Award Type'] != 'sub-contract'
            or location['location_country_code'] != 'CAN' or not row['Sub-Award Amount'] > 0
            or not re.fullmatch(r'CONT_[A-Za-z0-9_.-]+', award)):
        raise ValueError('Unexpected USAspending coverage')
    prime, name = row['Prime Recipient Name'], row['Sub-Awardee Name']
    if not all([prime, name, row['Sub-Award ID'], row['Awarding Agency'], row['Prime Award ID']]):
        raise ValueError('Missing relationship')
    return dict(buyer=row['Awarding Agency'], prime=prime, name=name,
                key=row.get('Sub-Recipient UEI') or name, primeKey=row.get('Prime Award Recipient UEI') or prime,
                date=when.isoformat(), year=fy, ref=str(row['Sub-Award ID']), award=row['Prime Award ID'],
                value=row['Sub-Award Amount'], link=award)


def fetch_fy(fy):
    params = {'spending_level':'subawards', 'filters':{
        'time_period':[{'start_date':f'{fy-1}-10-01', 'end_date':f'{fy}-09-30'}],
        'award_type_codes':['A','B','C','D'], 'recipient_locations':[{'country':'CAN'}]},
        'fields':FIELDS, 'page':1, 'limit':100, 'sort':'Sub-Award Amount', 'order':'desc'}
    req = Request(USA, data=json.dumps(params).encode(), headers={'Content-Type':'application/json'})
    with urlopen(req, timeout=50) as response:
        data = json.load(response)
    if data['spending_level'] != 'subawards' or not data['results'] or (data['page_metadata']['hasNext'] and len(data['results']) != 100):
        raise ValueError('Missing US subaward sample')
    return [normalize(row, fy) for row in data['results'] if row['Sub-Award Amount'] > 0]


def refresh(today):
    end = today.year if today.month >= 10 else today.year - 1
    rows = []
    for fy in range(end-4, end+1):
        rows.extend(fetch_fy(fy))
        print(f'Validated FY{fy}', flush=True)
    pending = TARGET.with_suffix('.pending')
    pending.write_text(json.dumps(dict(checked=today.isoformat(), rows=rows),
                                  separators=(',', ':'), ensure_ascii=False)+'\n')
    pending.replace(TARGET)


if __name__ == '__main__':
    refresh(date.today())
