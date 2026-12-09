"""Wait for the current upload to appear in GitHub's artifact-list metadata."""
import json
import os
import time
import urllib.request

api = os.environ['GITHUB_API_URL'].rstrip('/')
repo = os.environ['GITHUB_REPOSITORY']
run = os.environ['GITHUB_RUN_ID']
expected_id = int(os.environ['PAGES_ARTIFACT_ID'])
expected_name = os.environ['PAGES_ARTIFACT_NAME']
url = f'{api}/repos/{repo}/actions/runs/{run}/artifacts?per_page=100'

for attempt in range(15):
    request = urllib.request.Request(url, headers={
        'Authorization': 'Bearer ' + os.environ['GITHUB_TOKEN'],
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Cache-Control': 'no-cache',
    })
    with urllib.request.urlopen(request, timeout=20) as response:
        artifacts = json.load(response)['artifacts']
    matches = [a for a in artifacts if a['name'] == expected_name and not a['expired']]
    if len(matches) == 1 and matches[0]['id'] == expected_id:
        print('Current Pages artifact is available for deployment.')
        break
    if len(matches) > 1:
        raise RuntimeError('Duplicate artifacts for the current deployment attempt.')
    if attempt == 14:
        raise RuntimeError('Uploaded Pages artifact is not visible in API metadata.')
    time.sleep(3)
