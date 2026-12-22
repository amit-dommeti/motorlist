"""Track changes to observed asking prices across successive inventory scans."""
from datetime import datetime, timezone

_MOVEMENT = ('priceChange', 'previousPrice', 'changedAt')


def _time(value):
    stamp = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if stamp.tzinfo is None:
        raise ValueError('Inventory timestamps need a time zone')
    return stamp.astimezone(timezone.utc)


def _offers(cars):
    indexed = {car['vin']: car for car in cars}
    if len(indexed) != len(cars):
        raise ValueError('Deduplicate inventory by VIN before computing history')
    return indexed


def _seller(car):
    return ' '.join((car.get('seller') or '').casefold().split())


def _comparable(old, car):
    # A different dealer or data provider can advertise different prices for
    # one VIN. Rebase rather than reporting those differences as price cuts.
    return bool(old and _seller(old) and _seller(old) == _seller(car)
                and old.get('source') and old['source'] == car['source']
                and old.get('condition') == car.get('condition'))


def enrich(previous, data):
    """Mutate a fresh snapshot. Do not modify the last successful snapshot.

    firstSeen refers to the VIN in this run of consecutive observations.
    priceHistory covers a continuous offer, with its original observation
    followed by at most 30 changes. Activity counts only the latest interval.
    """
    stamp = data['updated']
    now = _time(stamp)
    old_rows = _offers(previous.get('cars', []))
    rows = _offers(data['cars'])
    prior = previous.get('updated') if old_rows else None
    if prior and _time(prior) > now:
        raise ValueError('Refusing to replace a newer inventory scan')
    if old_rows and not prior:
        raise ValueError('Previous inventory has no observation timestamp')

    local = {v for v, c in rows.items() if not c.get('pickupOnly')}
    last_local = {v for v, c in old_rows.items() if not c.get('pickupOnly')}
    continuing = local & last_local
    activity = {
        'added': len(local - last_local) if prior else 0,
        'removed': len(last_local - local),
        'continuing': len(continuing),
        'dropped': 0, 'increased': 0, 'previousUpdated': prior,
    }
    for vin, car in rows.items():
        old = old_rows.get(vin)
        price, source = car['price'], car['source']
        for field in _MOVEMENT:
            car.pop(field, None)
        car['firstSeen'] = (old.get('firstSeen') or prior) if old else stamp
        if not _comparable(old, car):
            car['priceHistory'] = [[stamp, price, source]]
            continue

        before = old['price']
        points = old.get('priceHistory') or [[prior, before, source]]
        if points[-1][1:] != [before, source]:
            points = [[prior, before, source]]
        if price != before:
            if _time(prior) == now:
                raise ValueError('Cannot compute two different prices at the same observation time')
            car.update(priceChange=price - before, previousPrice=before, changedAt=stamp)
            points = points + [[stamp, price, source]]
            if vin in continuing:
                activity['dropped' if price < before else 'increased'] += 1
        elif all(old.get(k) is not None for k in _MOVEMENT):
            car.update({k: old[k] for k in _MOVEMENT})
        car['priceHistory'] = [points[0], *points[1:][-30:]]
    data['activity'] = activity
    return data
