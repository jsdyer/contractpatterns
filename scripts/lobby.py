"""Group disclosures for local name comparison without a second copy of the register."""
def register_rows(capture):
    names = {}
    buyers = {}
    for row in capture['records']:
        if row['kind'] not in ('Award','Amendment') or not row['vendor_key'] or row['vendor'] == 'Not reported':
            continue
        buyer = buyers.setdefault(row['department'],len(buyers))
        amendment = row['kind'] == 'Amendment'
        amount = row['amendment_value' if amendment else 'original_value']
        names.setdefault(row['vendor'],[]).append([row['date'], buyer, row['reference'], amount, int(amendment)])
    return dict(checked=capture['captured_at'][:10], start=capture['window_start'],
                end=capture['window_end'], buyers=list(buyers), names=names)
