"""Validate source plists and, when supplied, the actual compiled App.app."""
import argparse
import json
import plistlib
import subprocess
import sys
from pathlib import Path


def read_plist(path):
    with path.open('rb') as stream:
        return plistlib.load(stream)


def validate_target_resources(project):
    target = project['504EC3031FED79650016851F']
    resources = [project[phase] for phase in target['buildPhases'] if project[phase]['isa'] == 'PBXResourcesBuildPhase']
    # Localized storyboards are PBXVariantGroup objects and have no path.
    files = [project[project[file]['fileRef']] for phase in resources for file in phase['files']]
    assert any(file.get('isa') == 'PBXFileReference' and file.get('path') == 'PrivacyInfo.xcprivacy'
               for file in files), 'Manifest missing from App target resources'


def audit(bundle=None):
    root = Path(__file__).resolve().parent.parent
    source = root / 'ios/App/App'
    manifest = read_plist(source / 'PrivacyInfo.xcprivacy')
    info = read_plist(source / 'Info.plist')
    assert manifest['NSPrivacyTracking'] is False
    assert 'NSPrivacyTrackingDomains' not in manifest, 'Omit domains when tracking is disabled (TN3181)'
    if 'NSPrivacyAccessedAPITypes' in manifest:
        apis = manifest['NSPrivacyAccessedAPITypes']
        assert isinstance(apis, list) and apis, 'Omit unused API declarations (TN3181)'
        for api in apis:
            assert api.get('NSPrivacyAccessedAPIType')
            assert api.get('NSPrivacyAccessedAPITypeReasons')
    data = manifest['NSPrivacyCollectedDataTypes']
    assert len(data) > 0, 'Do not declare no collection for an authenticated fitness app'
    assert len({entry['NSPrivacyCollectedDataType'] for entry in data}) == len(data)
    for entry in data:
        assert entry['NSPrivacyCollectedDataTypeTracking'] is False
        assert isinstance(entry['NSPrivacyCollectedDataTypeLinked'], bool)
        assert entry['NSPrivacyCollectedDataTypePurposes']
    permissions = ['NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryUsageDescription']
    for permission in permissions:
        assert isinstance(info.get(permission), str) and len(info[permission]) >= 20, permission
    result = {'sourcePlists': 'passed', 'collectedDataTypes': len(data)}
    if sys.platform == 'darwin':
        project = json.loads(subprocess.check_output([
            'plutil', '-convert', 'json', '-o', '-',
            str(root / 'ios/App/App.xcodeproj/project.pbxproj'),
        ]))['objects']
        validate_target_resources(project)
        result['targetResources'] = 'passed'
    if bundle is not None:
        bundle = Path(bundle)
        compiled_manifest = read_plist(bundle / 'PrivacyInfo.xcprivacy')
        compiled_info = read_plist(bundle / 'Info.plist')
        assert compiled_manifest == manifest, 'Compiled manifest differs from source'
        for permission in permissions:
            assert compiled_info[permission] == info[permission], permission
        assert compiled_info['CFBundleIdentifier'] == 'br.com.coachfitpro.ios'
        assert 'iPhoneOS' in compiled_info['CFBundleSupportedPlatforms'], 'Expected device archive, not simulator'
        result.update(bundle=str(bundle), compiledManifest='passed', compiledPermissions='passed',
                      version=compiled_info['CFBundleShortVersionString'], build=compiled_info['CFBundleVersion'])
        dependencies = []
        for path in bundle.rglob('PrivacyInfo.xcprivacy'):
            if path == bundle / 'PrivacyInfo.xcprivacy':
                continue
            sdk = read_plist(path)
            warnings = []
            if sdk.get('NSPrivacyAccessedAPITypes') == []:
                warnings.append('TN3181: empty NSPrivacyAccessedAPITypes; review upstream SDK')
            dependencies.append({'path': str(path.relative_to(bundle)), 'warnings': warnings})
        result['dependencyManifests'] = dependencies
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--bundle')
    arguments = parser.parse_args()
    print(json.dumps(audit(arguments.bundle), indent=2))
