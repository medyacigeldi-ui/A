import requests
import sys
import time
from datetime import datetime

class IPTVAPITester:
    def __init__(self, base_url="https://stream-packages.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.subscription_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {response_data}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test health check endpoint"""
        success, response = self.run_test(
            "Health Check",
            "GET",
            "api/health",
            200
        )
        return success

    def test_register(self):
        """Test user registration with Turkish phone validation"""
        test_data = {
            "email": "test@example.com",
            "password": "123456",
            "full_name": "Test User",
            "phone": "05551234567",
            "address": "Test Address"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "api/auth/register",
            200,
            data=test_data
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            print(f"   Token obtained: {self.token[:20]}...")
            print(f"   User ID: {self.user_id}")
        
        return success

    def test_login(self):
        """Test user login"""
        # First clear token to test login independently
        self.token = None
        
        login_data = {
            "email": "test@example.com",
            "password": "123456"
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "api/auth/login",
            200,
            data=login_data
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            print(f"   Token obtained: {self.token[:20]}...")
        
        return success

    def test_invalid_phone_registration(self):
        """Test registration with invalid Turkish phone number"""
        test_data = {
            "email": "test2@example.com",
            "password": "123456",
            "full_name": "Test User 2",
            "phone": "1234567890",  # Invalid Turkish phone
            "address": "Test Address"
        }
        
        success, response = self.run_test(
            "Invalid Phone Registration",
            "POST",
            "api/auth/register",
            422,  # Validation error expected
            data=test_data
        )
        
        return success

    def test_get_user_profile(self):
        """Test getting user profile"""
        success, response = self.run_test(
            "Get User Profile",
            "GET",
            "api/user/profile",
            200
        )
        return success

    def test_trial_start(self):
        """Test starting free trial"""
        success, response = self.run_test(
            "Start Trial",
            "POST",
            "api/trial/start",
            200
        )
        
        if success:
            print(f"   Trial started, remaining: {response.get('remaining_seconds', 0)} seconds")
        
        return success

    def test_trial_status(self):
        """Test getting trial status"""
        success, response = self.run_test(
            "Get Trial Status",
            "GET",
            "api/trial/status",
            200
        )
        
        if success:
            print(f"   Trial active: {response.get('trial_active', False)}")
            print(f"   Remaining seconds: {response.get('remaining_seconds', 0)}")
        
        return success

    def test_subscription_plans(self):
        """Test getting subscription plans"""
        success, response = self.run_test(
            "Get Subscription Plans",
            "GET",
            "api/subscriptions/plans",
            200
        )
        
        if success:
            print(f"   Found {len(response)} subscription plans")
            for plan in response:
                print(f"   - {plan['name']}: {plan['price']} {plan['currency']}")
        
        return success

    def test_create_subscription(self):
        """Test creating subscription with bank transfer"""
        subscription_data = {
            "plan_type": "3_month",
            "payment_method": "bank_transfer"
        }
        
        success, response = self.run_test(
            "Create Subscription",
            "POST",
            "api/subscriptions/create",
            200,
            data=subscription_data
        )
        
        if success and 'subscription_id' in response:
            self.subscription_id = response['subscription_id']
            print(f"   Subscription ID: {self.subscription_id}")
            if 'bank_info' in response:
                print(f"   Bank: {response['bank_info']['bank_name']}")
                print(f"   IBAN: {response['bank_info']['iban']}")
        
        return success

    def test_channels_without_trial(self):
        """Test accessing channels without active trial or subscription"""
        # First, let's register a new user who hasn't started trial
        new_user_data = {
            "email": "test_no_trial@example.com",
            "password": "123456",
            "full_name": "Test User No Trial",
            "phone": "05559876543",
            "address": "Test Address"
        }
        
        # Register new user
        success, response = self.run_test(
            "Register User Without Trial",
            "POST",
            "api/auth/register",
            200,
            data=new_user_data
        )
        
        if not success:
            return False
        
        # Store current token
        old_token = self.token
        self.token = response['access_token']
        
        # Try to access channels (should fail)
        success, response = self.run_test(
            "Access Channels Without Trial",
            "GET",
            "api/channels",
            403  # Should be forbidden
        )
        
        # Restore original token
        self.token = old_token
        
        return success

    def test_channels_with_trial(self):
        """Test accessing channels with active trial"""
        success, response = self.run_test(
            "Access Channels With Trial",
            "GET",
            "api/channels",
            200
        )
        
        if success:
            print(f"   Found {len(response)} channels")
            for channel in response[:3]:  # Show first 3 channels
                print(f"   - {channel['name']} ({channel['category']})")
        
        return success

    def test_invalid_login(self):
        """Test login with invalid credentials"""
        login_data = {
            "email": "test@example.com",
            "password": "wrongpassword"
        }
        
        success, response = self.run_test(
            "Invalid Login",
            "POST",
            "api/auth/login",
            401,  # Unauthorized expected
            data=login_data
        )
        
        return success

    def test_duplicate_registration(self):
        """Test registering with existing email"""
        test_data = {
            "email": "test@example.com",  # Same email as first registration
            "password": "123456",
            "full_name": "Duplicate User",
            "phone": "05551111111",
            "address": "Test Address"
        }
        
        success, response = self.run_test(
            "Duplicate Email Registration",
            "POST",
            "api/auth/register",
            400,  # Bad request expected
            data=test_data
        )
        
        return success

def main():
    print("🚀 Starting IPTV API Testing...")
    print("=" * 50)
    
    tester = IPTVAPITester()
    
    # Test sequence
    tests = [
        ("Health Check", tester.test_health_check),
        ("User Registration", tester.test_register),
        ("Invalid Phone Registration", tester.test_invalid_phone_registration),
        ("User Login", tester.test_login),
        ("Invalid Login", tester.test_invalid_login),
        ("Duplicate Registration", tester.test_duplicate_registration),
        ("Get User Profile", tester.test_get_user_profile),
        ("Start Trial", tester.test_trial_start),
        ("Get Trial Status", tester.test_trial_status),
        ("Get Subscription Plans", tester.test_subscription_plans),
        ("Create Subscription", tester.test_create_subscription),
        ("Access Channels Without Trial", tester.test_channels_without_trial),
        ("Access Channels With Trial", tester.test_channels_with_trial),
    ]
    
    print(f"\n📋 Running {len(tests)} test scenarios...")
    
    for test_name, test_func in tests:
        try:
            test_func()
        except Exception as e:
            print(f"❌ {test_name} failed with exception: {str(e)}")
        
        # Small delay between tests
        time.sleep(0.5)
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        failed_tests = tester.tests_run - tester.tests_passed
        print(f"⚠️  {failed_tests} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())