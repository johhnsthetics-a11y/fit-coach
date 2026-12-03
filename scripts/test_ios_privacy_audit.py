import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('privacy_audit', Path(__file__).with_name('ios-privacy-audit.py'))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class PrivacyTargetTests(unittest.TestCase):
    def test_variant_group_does_not_require_a_path(self):
        project = {
            '504EC3031FED79650016851F': {'buildPhases': ['resources']},
            'resources': {'isa': 'PBXResourcesBuildPhase', 'files': ['storyboardBuild', 'privacyBuild']},
            'storyboardBuild': {'fileRef': 'storyboard'},
            'storyboard': {'isa': 'PBXVariantGroup', 'name': 'Main.storyboard', 'children': []},
            'privacyBuild': {'fileRef': 'privacy'},
            'privacy': {'isa': 'PBXFileReference', 'path': 'PrivacyInfo.xcprivacy'},
        }
        audit.validate_target_resources(project)
        project['resources']['files'].remove('privacyBuild')
        with self.assertRaisesRegex(AssertionError, 'missing from App target'):
            audit.validate_target_resources(project)


if __name__ == '__main__':
    unittest.main()
